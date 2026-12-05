export const fitnessGoals=Object.freeze({unspecified:'Not set',gain:'Gain',maintain:'Maintain',cut:'Cut',performance:'Train for performance'});
export function fitnessSnapshot(review,goal){
 const out={goal:Object.hasOwn(fitnessGoals,goal)?goal:'unspecified',logged_through:null,recorded_sets:null,recorded_sessions:null,incomplete:null};
 if(!review?.items?.length)return out;
 const sessions=[review.items,...review.otherDays];const n=sessions.flat().filter(x=>Number.isInteger(x.sets)&&x.sets>0&&x.sets<=100);
 const sets=n.reduce((s,x)=>s+x.sets,0);
 if(sets>500||sessions.length>7)return out;
 return {...out,logged_through:review.date,recorded_sets:sets,recorded_sessions:sessions.length,incomplete:sessions.some(s=>!s.length)||n.length!==sessions.flat().length};
}
