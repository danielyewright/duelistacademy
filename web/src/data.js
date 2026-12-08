export const sourceUrl = 'https://www.db.yugioh-card.com/yugiohdb/card_search.action?request_locale=en';
export const cards = [
  {id:'chick',name:'Lunalight Kaleido Chick',kind:'Monster',role:'Setup · Fusion identity',attribute:'DARK',level:4,description:'Can send a Lunalight monster from the Deck or Extra Deck to the GY as an activation cost. Its resolved effect lets its name be treated as that monster’s when used as Fusion Material that turn.',tip:'Separate the cost of sending from the effect that changes how its name can be treated.'},
  {id:'marten',name:'Lunalight Yellow Marten',kind:'Monster',role:'Extension · Resource loop',attribute:'DARK',level:4,description:'Can return another Lunalight card you control to the hand to Special Summon itself from the hand or GY. If sent to the GY by a card effect, it can search a Lunalight Spell/Trap.',tip:'Being sent as an activation cost does not satisfy “sent by a card effect.”'},
  {id:'fusion',name:'Lunalight Fusion',kind:'Spell',role:'Fusion access',attribute:'SPELL',description:'Fusion Summons a Lunalight Fusion Monster. If the opponent controls an Extra Deck-summoned monster, its additional material option can become available.',tip:'Confirm the opponent’s field and the exact material requirements before committing.'},
  {id:'tiger',name:'Lunalight Tiger',kind:'Monster',role:'Pendulum · Revival',attribute:'LIGHT',level:3,description:'Its Pendulum Effect can Special Summon a Lunalight monster from the GY, with restrictions on that revived monster.',tip:'Read the restrictions on a revived monster before building your next action around it.'},
  {id:'poly',name:'Polymerization',kind:'Spell',role:'Fusion access',attribute:'SPELL',description:'Fusion Summons a Fusion Monster using monsters from your hand or field as material.',tip:'A Fusion Summon must still satisfy the chosen monster’s listed materials.'}
];
export const lessons = [
  {id:'roles',title:'Know your engine',duration:'4 min',eyebrow:'01 / FOUNDATIONS',body:'A strong sequence starts with knowing what each card contributes. Kaleido Chick sets up the GY and helps meet Fusion material names. Yellow Marten extends your board and can recover a Spell/Trap when sent by a card effect. Fusion spells convert those resources into an Extra Deck monster.',takeaway:'Name the job of each card before you choose a sequence. Setup, extension and payoff are different jobs.'},
  {id:'cost',title:'Cost is not effect',duration:'6 min',eyebrow:'02 / CARD COMPREHENSION',body:'Kaleido Chick sends a monster to the GY as an activation cost. That happens before its effect resolves. Yellow Marten’s search requires it to be sent to the GY by a card effect. Sending it for Kaleido Chick’s cost does not meet that condition. This distinction matters even when the result on the board looks similar.',takeaway:'Track why a card moved, not just where it moved. A cost and a resolving effect are different events.'},
  {id:'sequence',title:'Plan before you commit',duration:'5 min',eyebrow:'03 / DECISION MAKING',body:'Before using a once-per-turn effect, identify your intended Fusion Monster, check its materials, then work backwards. Ask which resources must remain on the field, which can be in hand and which effects still need to resolve. This is a planning exercise, not a full combo simulator or a claim about the current best competitive line.',takeaway:'Identify the payoff, verify its requirements, and preserve the resources you need to reach it.'}
];
export const questions = [
 {id:'cost',skill:'Card comprehension',title:'Same destination. Different reason.',context:'You activate Kaleido Chick’s first effect and send Yellow Marten from your Deck to the GY as its cost. Assume no other effects apply.',prompt:'Can Yellow Marten activate its Spell/Trap search from this send?',options:['Yes, because it reached the GY.','No, it was sent as a cost, not by an effect.','Only if Kaleido Chick’s effect is negated.'],answer:1,explanation:'Yellow Marten requires a send by a card effect. Kaleido Chick sends for its activation cost, so this send does not trigger that search.'},
 {id:'identity',skill:'Fusion planning',title:'Read the material, not the artwork.',context:'Kaleido Chick’s first effect resolved after sending a Lunalight monster. It remains face-up on your field. Assume no other effects change this situation.',prompt:'What does the resolved effect let you do?',options:['Use every effect of the sent monster.','Ignore all Fusion material requirements.','Treat Chick’s name as the sent monster’s when used as Fusion Material this turn.'],answer:2,explanation:'The effect changes how Chick’s name can be treated for Fusion Material that turn. It does not copy the sent monster’s effects or remove other material requirements.'},
 {id:'planning',skill:'Resource management',title:'Build a line with an exit.',context:'You are learning an unfamiliar Lunalight hand. You have several possible actions, but have not checked your intended Fusion Monster’s materials.',prompt:'Which habit makes your plan more reliable?',options:['Check the payoff’s materials and work backwards before spending resources.','Activate every available effect immediately.','Assume any three Lunalight monsters satisfy every Fusion Monster.'],answer:0,explanation:'Working backwards gives each action a purpose. Verify the listed materials and any restrictions before you commit resources.'}
];

export const curriculumVersion = 'lunalight-foundations-2';
export const learningSources = [
 {title:'Official card database',url:sourceUrl},
 {title:'Yellow Marten — official card text',url:'https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=14187&ope=2&request_locale=en'},
 {title:'Konami: conditions, activations and effects',url:'https://www.yugioh-card.com/en/play/psct/psct-3/'},
 {title:'Konami: clues on your cards',url:'https://www.yugioh-card.com/en/play/psct/psct-4/'}
];
const lessonDetails = {
 roles:{
  skill:'Engine roles',
  objectives:['Distinguish setup, extension and Fusion access.','Explain what Kaleido Chick’s name treatment does—and does not do.'],
  steps:[
   {title:'Give each card a job',text:'Kaleido Chick can prepare the GY and help satisfy a Fusion material name. Yellow Marten can put another body on the field. Polymerization provides a Fusion Summon using material in your hand or on your field. Having access to a payoff does not mean you have all its materials.'},
   {title:'Keep the boundaries clear',text:'Kaleido Chick’s resolved first effect does not copy another monster’s effects. It lets its name be treated as the sent monster’s when used as Fusion Material that turn, while it is face-up on the field. You still need the other materials and must respect all applicable restrictions.'}
  ],
  example:{situation:'Kaleido Chick’s first effect resolves after sending a Lunalight monster to the GY. You want to use Chick as Fusion Material this turn.',reasoning:'Treat the name change as one piece of your material plan. Check the intended Fusion Monster’s exact requirements and locate the remaining material before using your Fusion spell.',pitfall:'A matching name is not a copied effect, a free Fusion Summon or permission to ignore the other material requirements.'},
  check:{prompt:'Which job does Polymerization perform in this example?',options:['Provides access to a Fusion Summon.','Copies the effects of a Fusion Monster.','Automatically supplies every missing material.'],answer:0,explanation:'Polymerization performs the Fusion Summon. You still need eligible material in your hand or on your field.'}
 },
 cost:{
  skill:'Cost vs effect',
  objectives:['Identify activation actions separately from resolution.','Explain why Yellow Marten does not search when sent for Chick’s cost.'],
  steps:[
   {title:'Read the punctuation',text:'For activated effects using Problem-Solving Card Text, text before a colon states when the effect can be activated. The semicolon separates activation actions from the resolving effect. Activation actions can include costs and targeting; not everything before a semicolon is itself a cost.'},
   {title:'Track the cause of the move',text:'For Kaleido Chick’s first effect, sending the monster is an activation cost. Yellow Marten’s search requires a send by card effect. A move to the same zone can have a different cause, so “it reached the GY” is not enough to decide whether its search can activate.'}
  ],
  example:{situation:'You activate Kaleido Chick and send Yellow Marten from the Deck as its cost. The opponent then negates only Chick’s effect, not its activation. Assume nothing else changes the situation.',reasoning:'Marten has already been sent to pay the cost. Negating the effect does not return that cost. Marten still was not sent by a card effect, so this send does not qualify for its search.',pitfall:'Do not turn a paid cost into a resolving effect just because that effect was negated.'},
  check:{prompt:'Does negating only Chick’s effect undo its already-paid send cost?',options:['Yes, the card goes back to the Deck.','No, the cost has already been paid.','Only if the sent card is Yellow Marten.'],answer:1,explanation:'The send happened at activation. Negating only the effect does not refund its cost, and does not make that send occur by effect.'}
 },
 sequence:{
  skill:'Resource planning',
  objectives:['Work backwards from a stated Fusion requirement.','Choose a legal action that preserves the resources for that goal.'],
  steps:[
   {title:'Write down the goal first',text:'Start with the intended Fusion Monster and read its requirements. Then check where its materials can come from under the Fusion effect you intend to use. For Polymerization, this means eligible monsters in your hand or on your field—not arbitrary monsters in your GY.'},
   {title:'Audit each commitment',text:'Before activating an effect, ask what it costs, what it adds, and which resource must remain available afterwards. Do not activate Kaleido Chick merely because you can: a particular goal may not need its send or name treatment.'}
  ],
  example:{situation:'For this simplified exercise, your chosen Fusion Monster requires two Lunalight monsters. Kaleido Chick is on your field; Yellow Marten and Polymerization are in your hand. All materials are eligible, the summon is allowed, and no other effects or restrictions apply.',reasoning:'Polymerization can use Chick from the field and Marten from the hand. You do not need to Special Summon Marten first just to make these two materials available.',pitfall:'More actions do not automatically make a stronger line. Verify that an extra action actually helps the stated goal.'},
  check:{prompt:'Under these assumptions, must you Special Summon Marten before using it from hand with Polymerization?',options:['Yes, both materials must be on the field.','Yes, all Lunalight materials must come from the GY.','No, Polymerization can use the eligible material in hand.'],answer:2,explanation:'Polymerization uses materials from your hand or field. With the stated conditions, an extra Special Summon is unnecessary for this goal.'}
 }
};
lessons.forEach(lesson=>Object.assign(lesson,lessonDetails[lesson.id]));
Object.assign(questions[0],{lessonId:'cost',wrongFeedback:[
 'Destination is only half the story. Marten also cares about the cause of the send.',null,
 'Negating the resolving effect does not change how the activation cost was paid.'
]});
Object.assign(questions[1],{lessonId:'roles',wrongFeedback:[
 'A name can satisfy a material requirement without granting the sent monster’s effects.',
 'Changing a material name does not remove the rest of a Fusion Monster’s requirements.',null
]});
Object.assign(questions[2],{lessonId:'sequence',wrongFeedback:[null,
 'Spending resources before checking the goal can leave you without eligible materials.',
 'Different Fusion Monsters can require different names or combinations. Read the intended payoff first.'
]});
questions.push(
 {id:'paid-cost',lessonId:'cost',skill:'Cost vs effect',title:'The effect stops. The cost stays.',context:'You activate Kaleido Chick’s first effect, sending Yellow Marten from the Deck as its cost. An opponent negates only Chick’s effect. No other effects apply.',prompt:'What happens to the already-paid send cost?',options:['Yellow Marten returns to the Deck.','Yellow Marten remains in the GY; the send is still a cost.','The send becomes a card effect and allows Marten to search.'],answer:1,explanation:'The cost was paid before resolution. Negating only the effect does not refund the cost or reclassify the send.',wrongFeedback:['An effect negation is not a refund of activation costs.',null,'The cause of the send does not change when the effect is negated.']},
 {id:'engine-role',lessonId:'roles',skill:'Engine roles',title:'Find the missing job.',context:'You have eligible Lunalight Fusion Materials in hand and on the field. The intended Fusion Summon is allowed, but you still need an effect that performs it.',prompt:'Which card fills the Fusion-access role in this sample?',options:['Polymerization.','Yellow Marten’s self-Special Summon effect.','Kaleido Chick’s name-treatment effect alone.'],answer:0,explanation:'Polymerization provides the Fusion Summon. The other two effects can help prepare resources but do not themselves perform this Fusion Summon.',wrongFeedback:[null,'Putting another monster on the field does not itself perform a Fusion Summon.','Name treatment helps meet materials; it is not an effect that Fusion Summons.']},
 {id:'hand-material',lessonId:'sequence',skill:'Resource planning',title:'Keep the line purposeful.',context:'For this simplified exercise, the chosen Fusion requires two Lunalight monsters. Chick is on the field; Marten and Polymerization are in your hand. All material is eligible, the summon is allowed and no other effects or restrictions apply.',prompt:'Which action directly reaches this stated goal?',options:['Send Marten from hand to the GY with no effect.','Use Polymerization with Chick on the field and Marten in hand.','First copy every effect of the intended Fusion Monster with Chick.'],answer:1,explanation:'Under the stated assumptions, Polymerization can use Chick on the field and Marten in hand. No extra summon is needed to make those materials available.',wrongFeedback:['You cannot move a card to the GY arbitrarily; this also removes it from Polymerization’s hand/field material pool.',null,'Chick’s name-treatment effect does not copy a monster’s effects.']}
);
