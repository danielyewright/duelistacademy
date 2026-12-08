"""Use a uniquely named disposable test database on the configured test server."""
import json
import os
import unittest
from unittest.mock import patch
from uuid import UUID, uuid4
from datetime import datetime, timedelta, timezone
from models import User, AuthSession
from services.auth import COOKIE_NAME, limiter, token_digest

import psycopg
from psycopg import sql
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.engine import make_url
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from config import API_ROOT, get_settings
from database import get_engine
from main import app
from models import Card, Course, CourseVersion, Lesson, Question
from seed import SEED_FILE, seed_content


@unittest.skipUnless(bool(os.environ.get('TEST_DATABASE_URL')), 'Set TEST_DATABASE_URL for the development test server')
class PostgreSQLTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        base = make_url(os.environ['TEST_DATABASE_URL'])
        if base.database in {'postgres', 'template0', 'template1'}:
            raise RuntimeError('TEST_DATABASE_URL must name a dedicated development test database')
        cls.database_name = 'duelist_test_' + uuid4().hex
        cls.admin_url = base.set(drivername='postgresql', database='postgres').render_as_string(hide_password=False)
        with psycopg.connect(cls.admin_url, autocommit=True) as admin:
            admin.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(cls.database_name)))
        cls.client = None
        cls.environment = None
        cls.engine = None
        cls.addClassCleanup(cls.cleanup_database)
        cls.environment = patch.dict(os.environ, {'DATABASE_URL': base.set(database=cls.database_name).render_as_string(hide_password=False)})
        cls.environment.start()
        get_engine.cache_clear()
        get_settings.cache_clear()
        cls.engine = get_engine()
        cls.config = Config(str(API_ROOT / 'alembic.ini'))
        command.upgrade(cls.config, 'head')
        with Session(get_engine()) as db, db.begin():
            seed_content(db)
        cls.client = TestClient(app)

    @classmethod
    def cleanup_database(cls):
        try:
            if cls.client is not None:
                cls.client.close()
            if cls.engine is not None:
                cls.engine.dispose()
        finally:
            get_engine.cache_clear()
            get_settings.cache_clear()
            if cls.environment is not None:
                cls.environment.stop()
            with psycopg.connect(cls.admin_url, autocommit=True) as admin:
                admin.execute(sql.SQL('DROP DATABASE {} WITH (FORCE)').format(sql.Identifier(cls.database_name)))

    def setUp(self):
        self.client.cookies.clear()
        limiter.clear()

    def register(self, client=None, email=None, name="First duelist"):
        client = client or self.client
        email = email or f"duelist-{uuid4().hex}@example.com"
        result = client.post('/api/v1/auth/register', headers={"Origin": get_settings().allowed_origins[0]}, json={"email": email, "password": "A strong training passphrase 123!", "display_name": name})
        self.assertEqual(result.status_code, 201, result.text)
        return result, email

    def auth_headers(self, result):
        return {"Origin": get_settings().allowed_origins[0], "X-CSRF-Token": result.json()['csrf_token']}

    def test_courses_are_published_and_ordered(self):
        response = self.client.get('/api/v1/courses')
        self.assertEqual(response.status_code, 200)
        self.assertEqual([c['id'] for c in response.json()['items']], ['lunalight-foundations'])
        detail = self.client.get('/api/v1/courses/lunalight-foundations').json()
        self.assertTrue(detail['sample'])
        self.assertEqual([l['id'] for l in detail['lessons']], ['roles', 'cost', 'sequence'])
        with Session(get_engine()) as db, db.begin():
            course = Course(slug='unpublished', title='Draft', summary='Not public')
            db.add(course)
            db.flush()
            db.add(CourseVersion(course_id=course.id, version='draft', published=False, sample=True, sources=[], content_hash='0'*64))
        self.assertEqual(self.client.get('/api/v1/courses/unpublished').status_code, 404)
        self.assertNotIn('unpublished', [c['id'] for c in self.client.get('/api/v1/courses').json()['items']])

    def test_public_lesson_omits_private_answers(self):
        response = self.client.get('/api/v1/courses/lunalight-foundations/lessons/cost')
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data['objectives']), 2)
        self.assertEqual(set(data['quickCheck']), {'prompt', 'options'})
        def keys(value):
            if isinstance(value, dict):
                return set(value) | set().union(*(keys(v) for v in value.values()))
            if isinstance(value, list):
                return set().union(*(keys(v) for v in value))
            return set()
        self.assertFalse({'answer', 'correct_choice', 'explanation', 'wrongFeedback', 'wrong_feedback'} & keys(data))
        with Session(get_engine()) as db:
            self.assertEqual(db.scalar(select(func.count()).select_from(Question)), 6)

    def test_card_search_filter_pagination_and_literal_wildcards(self):
        results = self.client.get('/api/v1/cards?q=YELLOW').json()
        self.assertEqual(results['total'], 1)
        self.assertEqual(results['items'][0]['id'], 'marten')
        self.assertEqual(self.client.get('/api/v1/cards?type=Spell').json()['total'], 2)
        self.assertEqual(self.client.get('/api/v1/cards?limit=2&offset=4').json()['total'], 5)
        self.assertEqual(len(self.client.get('/api/v1/cards?limit=2&offset=4').json()['items']), 1)
        self.assertEqual(self.client.get('/api/v1/cards?q=%25').json()['total'], 0)
        self.assertEqual(self.client.get('/api/v1/cards?q=nonexistent').json()['items'], [])
        self.assertEqual(self.client.get('/api/v1/cards/marten').json()['name'], 'Lunalight Yellow Marten')
        for path in ['/api/v1/cards?limit=101', '/api/v1/cards?offset=-1', '/api/v1/cards?type=bad']:
            self.assertEqual(self.client.get(path).status_code, 422)

    def test_missing_content_returns_404(self):
        for path in ['/api/v1/courses/missing', '/api/v1/courses/lunalight-foundations/lessons/missing', '/api/v1/cards/missing']:
            self.assertEqual(self.client.get(path).status_code, 404)

    def test_seed_is_idempotent_and_refuses_existing_version_edits(self):
        with Session(get_engine()) as db:
            before = set(db.scalars(select(Lesson.id)).all())
        with Session(get_engine()) as db, db.begin():
            self.assertFalse(seed_content(db)['created'])
            self.assertFalse(seed_content(db)['created'])
        with Session(get_engine()) as db:
            self.assertEqual(before, set(db.scalars(select(Lesson.id)).all()))
            self.assertEqual(db.scalar(select(func.count()).select_from(Card)), 5)
        changed = json.loads(SEED_FILE.read_text())
        changed['lessons'][0]['title'] = 'Edited existing version'
        with Session(get_engine()) as db, db.begin():
            with self.assertRaisesRegex(ValueError, 'existing version'):
                seed_content(db, changed)

    def test_invalid_answer_index_is_rejected_by_postgresql(self):
        with Session(get_engine()) as db:
            question = db.scalar(select(Question).limit(1))
            question.correct_choice = 99
            with self.assertRaises(IntegrityError):
                db.flush()
            db.rollback()

    def test_migration_round_trip_readiness_and_schema_drift(self):
        self.assertEqual(self.client.get('/api/v1/ready').status_code, 200)
        command.downgrade(self.config, 'base')
        self.assertEqual(self.client.get('/api/v1/health').status_code, 200)
        self.assertEqual(self.client.get('/api/v1/ready').status_code, 503)
        unavailable = self.client.get('/api/v1/courses')
        self.assertEqual(unavailable.status_code, 503)
        self.assertNotIn('password', unavailable.text.lower())
        command.upgrade(self.config, 'head')
        with Session(get_engine()) as db, db.begin():
            seed_content(db)
        command.check(self.config)
        self.assertEqual(self.client.get('/api/v1/ready').status_code, 200)


    def test_registration_cookie_hashed_credentials_and_logout(self):
        result, email = self.register()
        self.assertIn('HttpOnly', result.headers['set-cookie'])
        self.assertIn('SameSite=lax', result.headers['set-cookie'])
        self.assertIn('Path=/api', result.headers['set-cookie'])
        token = self.client.cookies.get(COOKIE_NAME)
        with Session(get_engine()) as db:
            user = db.scalar(select(User).where(User.email == email))
            self.assertTrue(user.password_hash.startswith('$argon2'))
            saved = db.scalar(select(AuthSession).where(AuthSession.user_id == user.id))
            self.assertEqual(saved.token_hash, token_digest(token))
            self.assertNotEqual(saved.token_hash, token)
        self.assertNotIn('password', json.dumps(result.json()))
        self.assertEqual(self.client.get('/api/v1/auth/session').json()['user']['email'], email)
        self.assertEqual(self.client.post('/api/v1/auth/logout', headers=self.auth_headers(result)).status_code, 204)
        self.assertEqual(self.client.get('/api/v1/me').status_code, 401)
        self.client.cookies.set(COOKIE_NAME, token, path='/api')
        self.assertEqual(self.client.get('/api/v1/me').status_code, 401)

    def test_login_normalization_rotation_and_generic_failures(self):
        result, email = self.register()
        old_token = self.client.cookies.get(COOKIE_NAME)
        headers = {'Origin': get_settings().allowed_origins[0]}
        for target in [email, 'missing@example.com']:
            failed = self.client.post('/api/v1/auth/login', headers=headers, json={'email':target,'password':'Wrong training passphrase 123!'})
            self.assertEqual(failed.status_code, 401)
            self.assertEqual(failed.json()['detail'], 'Email or password is incorrect')
        logged_in = self.client.post('/api/v1/auth/login', headers=headers, json={'email':email.upper(),'password':'A strong training passphrase 123!'})
        self.assertEqual(logged_in.status_code, 200)
        self.assertNotEqual(self.client.cookies.get(COOKIE_NAME), old_token)
        self.assertEqual(self.client.get('/api/v1/me').json()['email'], email)
        with TestClient(app) as old_browser:
            old_browser.cookies.set(COOKIE_NAME, old_token, path='/api')
            self.assertEqual(old_browser.get('/api/v1/me').status_code, 401)

    def test_csrf_origin_and_profile_ownership(self):
        first, _ = self.register(name='First duelist')
        with TestClient(app) as other:
            second, _ = self.register(other, name='Second duelist')
            first_headers = self.auth_headers(first)
            self.assertEqual(other.patch('/api/v1/me',headers=first_headers,json={'display_name':'Wrong owner'}).status_code,403)
            self.assertEqual(other.get('/api/v1/me').json()['display_name'],'Second duelist')
        self.assertEqual(self.client.patch('/api/v1/me',headers={'Origin':get_settings().allowed_origins[0]},json={'display_name':'Missing CSRF'}).status_code,403)
        bad_origin={**self.auth_headers(first),'Origin':'https://attacker.invalid'}
        self.assertEqual(self.client.patch('/api/v1/me',headers=bad_origin,json={'display_name':'Bad origin'}).status_code,403)
        self.assertEqual(self.client.patch('/api/v1/me',headers=self.auth_headers(first),json={'display_name':'  Updated duelist  '}).json()['display_name'],'Updated duelist')
        self.assertEqual(self.client.get('/api/v1/me').json()['display_name'],'Updated duelist')
        self.assertEqual(self.client.patch('/api/v1/me',headers=self.auth_headers(first),json={'display_name':'bad','id':str(uuid4())}).status_code,422)
        self.assertEqual(self.client.get('/api/v1/me').headers['cache-control'],'no-store')

    def test_expired_sessions_cannot_access_profile(self):
        result, email = self.register()
        token=self.client.cookies.get(COOKIE_NAME)
        with Session(get_engine()) as db, db.begin():
            session=db.scalar(select(AuthSession).where(AuthSession.token_hash==token_digest(token)))
            session.expires_at=datetime.now(timezone.utc)-timedelta(seconds=1)
        self.assertEqual(self.client.get('/api/v1/me').status_code,401)
        self.assertEqual(self.client.patch('/api/v1/me',headers=self.auth_headers(result),json={'display_name':'Expired'}).status_code,401)

    def test_registration_validation_and_origin_do_not_leak_passwords(self):
        headers={'Origin':get_settings().allowed_origins[0]}
        body={'email':f'{uuid4().hex}@example.com','password':'BAD!','display_name':'Duelist'}
        invalid=self.client.post('/api/v1/auth/register',headers=headers,json=body)
        self.assertEqual(invalid.status_code,422)
        self.assertNotIn('BAD!',invalid.text)
        body['password']='A strong training passphrase 123!'
        self.assertEqual(self.client.post('/api/v1/auth/register',json=body).status_code,403)
        self.assertEqual(self.client.post('/api/v1/auth/register',headers={'Origin':'null'},json=body).status_code,403)
        registered=self.client.post('/api/v1/auth/register',headers=headers,json=body)
        self.assertEqual(registered.status_code,201)
        duplicate=self.client.post('/api/v1/auth/register',headers=headers,json={**body,'email':body['email'].upper()})
        self.assertEqual(duplicate.status_code,409)

    def test_authentication_attempts_are_throttled(self):
        headers={'Origin':get_settings().allowed_origins[0]}
        body={'email':'missing@example.com','password':'Wrong training passphrase 123!'}
        for _ in range(10):
            self.assertEqual(self.client.post('/api/v1/auth/login',headers=headers,json=body).status_code,401)
        denied=self.client.post('/api/v1/auth/login',headers=headers,json=body)
        self.assertEqual(denied.status_code,429)
        self.assertEqual(denied.headers['retry-after'],'60')

    def start_practice(self, result, lesson='cost', request_id=None, client=None):
        client=client or self.client
        body={'lesson_id':lesson,'request_id':request_id or str(uuid4())}
        response=client.post('/api/v1/assessment-sessions',headers=self.auth_headers(result),json=body)
        self.assertEqual(response.status_code,200,response.text)
        return response.json()

    def test_learning_completions_are_idempotent_and_owned(self):
        result,_=self.register()
        headers=self.auth_headers(result)
        body={'version':'lunalight-foundations-2'}
        for _ in range(2):
            self.assertEqual(self.client.put('/api/v1/me/lesson-completions/roles',headers=headers,json=body).status_code,200)
        progress=self.client.get('/api/v1/me/progress').json()
        self.assertEqual(progress['lessons'],['roles'])
        self.assertEqual(progress['attempts'],[])
        self.assertTrue(all(s['status']=='unassessed' for s in progress['skills']))
        with Session(get_engine()) as db:
            from models import LessonCompletion
            self.assertEqual(db.scalar(select(func.count()).select_from(LessonCompletion)),1)
        self.assertEqual(self.client.put('/api/v1/me/lesson-completions/cost',headers=headers,json={'version':'wrong'}).status_code,409)
        self.assertEqual(self.client.put('/api/v1/me/lesson-completions/missing',headers=headers,json=body).status_code,404)
        self.assertEqual(self.client.put('/api/v1/me/lesson-completions/cost',json=body).status_code,403)
        with TestClient(app) as other:
            self.register(other)
            self.assertEqual(other.get('/api/v1/me/progress').json()['lessons'],[])
        check=self.client.post('/api/v1/me/lesson-checks/cost',headers=headers,json={**body,'choice':1})
        self.assertTrue(check.json()['correct'])
        self.assertEqual(self.client.get('/api/v1/me/progress').json()['attempts'],[])

    def test_learning_server_scores_locks_answers_and_completes_once(self):
        result,_=self.register();headers=self.auth_headers(result)
        session=self.start_practice(result);path='/api/v1/assessment-sessions/'+session['id']
        self.assertEqual(session['total'],2)
        self.assertNotIn('answer',session['next_question'])
        self.assertNotIn('snapshot',session)
        self.assertEqual(self.client.post(path+'/complete',headers=headers).status_code,409)
        first={'question_id':session['next_question']['question_id'],'choice':0}
        answered=self.client.post(path+'/answers',headers=headers,json=first)
        self.assertEqual(answered.status_code,200)
        self.assertFalse(answered.json()['responses'][0]['correct'])
        retry=self.client.post(path+'/answers',headers=headers,json=first)
        self.assertEqual(retry.json()['answered'],1)
        self.assertEqual(self.client.post(path+'/answers',headers=headers,json={**first,'choice':1}).status_code,409)
        self.assertEqual(self.client.get('/api/v1/me/progress').json()['attempts'],[])
        next_question=retry.json()['next_question']
        self.assertNotIn('explanation',next_question)
        self.assertEqual(self.client.post(path+'/answers',headers=headers,json={'question_id':next_question['question_id'],'choice':1,'score':999}).status_code,422)
        self.assertEqual(self.client.post(path+'/answers',headers=headers,json={'question_id':next_question['question_id'],'choice':1}).status_code,200)
        complete=self.client.post(path+'/complete',headers=headers).json()
        self.assertEqual(complete['score'],1)
        self.assertEqual(self.client.post(path+'/complete',headers=headers).json()['completed_at'],complete['completed_at'])
        progress=self.client.get('/api/v1/me/progress').json()
        self.assertEqual(len(progress['attempts']),1)
        self.assertEqual(progress['attempts'][0]['score'],1)
        self.assertEqual(progress['attempts'][0]['source'],'server')
        self.assertEqual(progress['active_sessions'],[])
        cost=next(s for s in progress['skills'] if s['lessonId']=='cost')
        self.assertEqual((cost['tested'],cost['correct'],cost['status']),(2,1,'review'))

    def test_learning_ownership_order_and_resume(self):
        result,_=self.register();headers=self.auth_headers(result)
        session=self.start_practice(result);path='/api/v1/assessment-sessions/'+session['id']
        with Session(get_engine()) as db:
            from models import AssessmentSession
            pinned=db.get(AssessmentSession,UUID(session['id'])).snapshot
        self.assertEqual(self.client.post(path+'/answers',headers=headers,json={'question_id':pinned[1]['question_id'],'choice':1}).status_code,409)
        self.assertEqual(self.client.post(path+'/answers',headers=headers,json={'question_id':pinned[0]['question_id'],'choice':99}).status_code,422)
        self.assertEqual(self.client.post(path+'/answers',headers=headers,json={'question_id':pinned[0]['question_id'],'choice':True}).status_code,422)
        self.client.post(path+'/answers',headers=headers,json={'question_id':pinned[0]['question_id'],'choice':1})
        resume=self.client.get(path).json()
        self.assertEqual(resume['answered'],1)
        self.assertEqual(resume['next_question']['question_id'],pinned[1]['question_id'])
        self.assertEqual(self.client.get('/api/v1/me/progress').json()['active_sessions'][0]['id'],session['id'])
        with TestClient(app) as other:
            other_result,_=self.register(other)
            for response in [other.get(path),other.post(path+'/answers',headers=self.auth_headers(other_result),json={'question_id':pinned[1]['question_id'],'choice':1}),other.post(path+'/complete',headers=self.auth_headers(other_result))]:
                self.assertEqual(response.status_code,404)
        with TestClient(app) as guest:
            self.assertEqual(guest.get(path).status_code,401)

    def test_learning_start_retry_and_snapshot_are_stable(self):
        result,_=self.register();headers=self.auth_headers(result);key=str(uuid4())
        first=self.start_practice(result,request_id=key)
        self.assertEqual(self.start_practice(result,request_id=key)['id'],first['id'])
        self.assertEqual(self.client.post('/api/v1/assessment-sessions',headers=headers,json={'lesson_id':'roles','request_id':key}).status_code,409)
        question_id=first['next_question']['question_id']
        with Session(get_engine()) as db, db.begin():
            question=db.get(Question,UUID(question_id));original=question.correct_choice;question.correct_choice=0
        try:
            response=self.client.post('/api/v1/assessment-sessions/'+first['id']+'/answers',headers=headers,json={'question_id':question_id,'choice':1})
            self.assertTrue(response.json()['responses'][0]['correct'])
        finally:
            with Session(get_engine()) as db, db.begin():db.get(Question,UUID(question_id)).correct_choice=original

    def test_learning_concurrent_start_and_answer_are_idempotent(self):
        from concurrent.futures import ThreadPoolExecutor
        from models import AssessmentAnswer,AssessmentSession
        result,_=self.register();headers=self.auth_headers(result);key=str(uuid4())
        def start():
            with TestClient(app) as client:
                client.cookies.update(self.client.cookies)
                return client.post('/api/v1/assessment-sessions',headers=headers,json={'lesson_id':'cost','request_id':key})
        with ThreadPoolExecutor(max_workers=2) as pool:responses=list(pool.map(lambda _:start(),range(2)))
        self.assertEqual([r.status_code for r in responses],[200,200])
        self.assertEqual(responses[0].json()['id'],responses[1].json()['id'])
        session=responses[0].json();path='/api/v1/assessment-sessions/'+session['id']+'/answers'
        body={'question_id':session['next_question']['question_id'],'choice':1}
        def answer():
            with TestClient(app) as client:
                client.cookies.update(self.client.cookies)
                return client.post(path,headers=headers,json=body)
        with ThreadPoolExecutor(max_workers=2) as pool:responses=list(pool.map(lambda _:answer(),range(2)))
        self.assertEqual([r.status_code for r in responses],[200,200])
        with Session(get_engine()) as db:
            self.assertEqual(db.scalar(select(func.count()).select_from(AssessmentAnswer).where(AssessmentAnswer.session_id==UUID(session['id']))),1)

    def test_learning_full_session_and_focused_retry_update_only_tested_skills(self):
        result,_=self.register();headers=self.auth_headers(result)
        full=self.start_practice(result,lesson=None)
        self.assertEqual(full['total'],6)
        path='/api/v1/assessment-sessions/'+full['id']
        for choice in [1,2,0,1,0,1]:
            full=self.client.post(path+'/answers',headers=headers,json={'question_id':full['next_question']['question_id'],'choice':choice}).json()
        complete=self.client.post(path+'/complete',headers=headers).json()
        self.assertEqual(complete['score'],6)
        self.assertTrue(all(s['status']=='practiced' for s in self.client.get('/api/v1/me/progress').json()['skills']))
        focused=self.start_practice(result);path='/api/v1/assessment-sessions/'+focused['id']
        for choice in [0,1]:
            focused=self.client.post(path+'/answers',headers=headers,json={'question_id':focused['next_question']['question_id'],'choice':choice}).json()
        self.client.post(path+'/complete',headers=headers)
        skills={s['lessonId']:s for s in self.client.get('/api/v1/me/progress').json()['skills']}
        self.assertEqual(skills['cost']['status'],'review')
        self.assertEqual(skills['roles']['status'],'practiced')
        self.assertEqual(skills['sequence']['status'],'practiced')
