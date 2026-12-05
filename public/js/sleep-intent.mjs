// Handle personal sleep-loss reports before logging or a remote answer. No text leaves the browser.
const normalize=text=>text.toLowerCase().replace(/[’‘']/g,'').replace(/[–—-]/g,' ').replace(/\s+/g,' ').trim();
const duration=/\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|a couple(?: of)?|several|a|an)\s*(hours?|hrs?|days?|nights?)\b/g;
const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,'a couple':2,'a couple of':2,several:3,a:1,an:1};
const notSleeping=/\b(?:didnt|did not|havent|have not|hasnt|has not|hadnt|had not|cant|cannot|couldnt|could not|dont|do not)\s+(?:(?:been able to|really|even|manage to|get any)\s+)*(?:sleep|slept|fall asleep|gone to sleep|gotten (?:any )?sleep|had (?:any )?sleep|get (?:any )?sleep|shut my eyes)\b|\b(?:no|zero|little to no|barely any|hardly any|almost no|barely got any) sleep\b|\b(?:barely|hardly|only just) slept\b|\b(?:awake for|been up for|(?:been|im|i am) (?:wide )?awake since|up since)\b|\b(?:been awake|stayed awake|been up)\s+\d+\s*(?:hrs?|hours?|days?|nights?)\b/;
const emergencySigns=/\b(?:hallucinat\w*|seeing (?:or hearing )?(?:things|people|shadows) (?:that )?(?:arent there|that (?:no one|nobody) else (?:sees|can see))|hearing (?:voices|things that arent there)|(?:im|i am|feel|feeling|becoming|really|get(?:ting)?) (?:very |so |really )?confused|disorient\w*|(?:dont|do not) feel safe|feel unsafe|might hurt (?:myself|someone))\b/;
const generic=/^(?:(?:hey|bro|dude)[, ]+)?(?:what happens (?:if|when)|how long can (?:a|the|someone|people)|why (?:do|does) (?:people|someone))\b/;
const hasEmergencySign=q=>{const seen=q.match(emergencySigns);return Boolean(seen&&!/\b(?:no|not|without|never)\s*(?:any |been |really |feeling )?$/i.test(q.slice(0,seen.index)));};
const pastResolved=/\b(?:last year|years ago|months ago|used to|back in \d{4}|slept (?:fine|normally|well) since|sleeping (?:fine|normally|well) now)\b/;
export function sleepLossIntent(text){
 const q=normalize(text);
 if(pastResolved.test(q)||generic.test(q)&&!/\b(?:i|ive|im|my)\b/.test(q))return null;
 const loss=q.match(notSleeping);
 const veryLittle=q.match(/\b(?:slept|got) (?:only )?(?:about |around )?(\d+(?:\.\d+)?|one|two|three|four)\s*(?:hours?|hrs?)\b(?: of sleep)?\s+(?:total\s+)?(?:in|over|across)\b/);
 if(!loss&&(!veryLittle||((words[veryLittle[1]]??+veryLittle[1])>4)))return null;
 // Use the span around the report, not unrelated numbers before it (e.g. “slept for 8 hours”).
 const start=(loss??veryLittle).index, evidence=q.slice(Math.max(0,start-36),start+132);
 const amounts=[...evidence.matchAll(duration)],longSpan=amounts.some(([,count,unit])=>(words[count]??+count)>=(/^(?:hours?|hrs?)$/.test(unit)?48:2));
 const wakeOnly=loss&&/\b(?:awake|been up|up since)\b/.test(loss[0]);
 if(wakeOnly&&!longSpan&&!/\b(?:since (?:last night|yesterday)|(?:couldnt|cant|cannot) (?:sleep|fall asleep))\b/.test(q)&&!hasEmergencySign(q))return null;
 if(hasEmergencySign(q))return 'emergency';
 if(longSpan)return 'urgent';
 return 'sleep-loss';
}
export const sleepGreeting=text=>/^(?:he|he+y+|hi+|hello+|yo|sup)[.! ]*$/i.test(text.trim());
export function sleepLossFollowup(text){
 return /^(?:(?:bro|dude|ok(?:ay)?)[, ]+)?(?:why|wht|wat|what(?: now| (?:do|should|can) i do| does that mean)?|how serious is (?:that|this|it)|is (?:that|this|it) (?:bad|serious|urgent|dangerous|normal)|(?:can|should) i (?:just |still )?(?:drive|go to work|wait|sleep it off))\b/i.test(normalize(text));
}
export function continueSleepLoss(prior,text){
 if(!prior)return null;
 const q=normalize(text);
 if(hasEmergencySign(q))return 'emergency';
 if(sleepLossFollowup(q))return prior;
 const n=q.match(/^(?:about |around |almost |its been |for )?(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|a couple(?: of)?|several|a|an)\s*(hours?|hrs?|days?|nights?)(?: (?:now|bro|dude|straight))?[.!?]*$/);
 if(n&&(words[n[1]]??+n[1])>=(/^(?:hours?|hrs?)$/.test(n[2])?48:2))return prior==='emergency'?prior:'urgent';
 if(n)return prior==='sleep-loss'?'short-reported':prior;
 return null;
}
export function sleepLossReply(level){
 if(level==='emergency')return 'Sleep loss with confusion, seeing or hearing things that aren’t there, or feeling unsafe can be an emergency. If this is happening now, call emergency services now and don’t drive yourself. If you can, ask someone to stay with you while you get help. Nothing was added to the log.';
 if(level==='short-reported')return 'Thanks for clarifying. If you’re unable to sleep and it’s affecting how you function, contact a healthcare professional. Avoid driving when drowsy. If you’re confused, seeing or hearing things that aren’t there, or feel unsafe, call emergency services now. Nothing was added to the log.';
 if(level==='urgent')return 'If you’ve had little or no sleep for about two days, please get urgent medical care today. Don’t drive yourself; ask someone to take you. If you’re confused, seeing or hearing things that aren’t there, or feel unsafe, call emergency services now. I haven’t logged anything.';
 return 'That sounds rough. How long has it been since you last got any sleep? If it’s been about two days with little or no sleep, get urgent medical care today and don’t drive yourself. If you’re confused, seeing or hearing things that aren’t there, or feel unsafe, call emergency services now. I haven’t logged anything.';
}
// Casual lead-ins on public questions should not prevent reviewed-topic retrieval.
export const sleepPublicQuestion=text=>text.trim().replace(/^(?:(?:bro|dude|hey|yo)[, !]+|(?:quick question|just wondering)[,: ]+)/i,'');
