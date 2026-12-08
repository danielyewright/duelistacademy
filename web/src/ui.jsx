import React from 'react';
export function Button({children,onClick,secondary=false,...props}) {return <button className={secondary?'btn-outline theme-secondary button secondary':'btn-solid theme-primary button'} onClick={onClick} {...props}>{children}</button>}
export function ProgressBar({value,label}) {return <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span className="progress-bar" style={{width:`${value}%`}}/></div>}
export function PageTitle({eyebrow,title,description}) {return <div className="page-title"><p className="eyebrow">{eyebrow}</p><h1>{title}<span className="blue">.</span></h1><p className="lede">{description}</p></div>}
