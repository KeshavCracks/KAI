import {sleepLossIntent} from './sleep-intent.mjs?v=1';
export const intentAgents=['fitness','nutrition','sleep','skincare','overall'];
export const intentLabels=['log','review','plan','learn','clarify','out_of_scope','sensitive'];
export const intentTextLimit=360;
// Best-effort preflight, not an anonymizer. The consent dialog still shows the exact text.
export function canInterpret(text){
 if(typeof text!=='string'||text!==text.trim()||text.length<4||text.length>intentTextLimit||!/[\p{L}]/u.test(text)||sleepLossIntent(text))return false;
 return !/https?:|www\.|[\w.+%-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[ ()-]*){10,}|\b(?:pass(?:word|code)|secret|api[ -]?key|token|otp|credential|authorization|bearer|reset link|aadh?aar|passport)\b|\b(?:gsk_|cfat_|sb_secret_|nvapi-|AIza)[\w-]+|\b(?:suicid\w*|self[ -]?harm|hurt myself|overdos\w*|chest pain|faint\w*|can[’']?t breathe|(?:trouble|difficulty) breathing|shortness of breath|hallucinat\w*|hearing voices|feel unsafe|unconscious|allergic reaction|swollen|swelling|burning|bleeding|seizur\w*|dizz\w*|emergency|unsafe|hurt|pain|injur\w*|rash|hives|diagnos\w*|medic(?:ine|ation|al)|prescri\w*|(?:cant|can[’']t|cannot) sleep)\b/i.test(text);
}
export function validIntent(result){
 return result&&typeof result==='object'&&Object.keys(result).sort().join(',')==='agent,intent'&&intentAgents.includes(result.agent)&&intentLabels.includes(result.intent);
}

export const chatMessageLimit=360;
export function chatQuestionOK(text){return typeof text==='string'&&text===text.trim()&&text.length>0&&text.length<=chatMessageLimit&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)&&canInterpret(text.length<4?text.padEnd(4,'.'):text);}
export function chatContextOK(history){
 return Array.isArray(history)&&history.length<=4&&history.length%2===0&&history.every((entry,index)=>entry&&Object.keys(entry).sort().join(',')==='role,text'&&entry.role===(index%2?'assistant':'user')&&(entry.role==='user'?chatQuestionOK(entry.text):typeof entry.text==='string'&&entry.text.trim()===entry.text&&entry.text.length>0&&entry.text.length<=720&&!/https?:\/\/|www\.|<\/?[a-z]/i.test(entry.text)));
}
export function validChatReply(value){return value&&Object.keys(value).sort().join(',')==='answer,sources'&&typeof value.answer==='string'&&value.answer.length>0&&value.answer.length<=720&&Array.isArray(value.sources)&&value.sources.length<=3&&value.sources.every(id=>typeof id==='string'&&/^[a-z-]{2,40}$/.test(id))&&new Set(value.sources).size===value.sources.length;}

// Credential/contact patterns are defense in depth, not an anonymizer.
export const privateContextText=text=>typeof text!=='string'||/[\u0000-\u001f\u007f]|https?:|www\.|[\w.+%-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[ ()-]*){10,}|<\/?[a-z]|\b(?:gsk_|cfat_|sb_(?:secret|publishable)_|nvapi-|AIza|gh[pousr]_|sk-(?:proj-)?)[\w-]{12,}|\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:password|passcode|credential|api[ -]?key|access token|home address|aadh?aar|passport)\b/i.test(text);
export function validBoardContext(rows){return Array.isArray(rows)&&rows.length<=5&&rows.every(row=>row&&Object.keys(row).sort().join(',')==='detail,kind'&&intentAgents.includes(row.kind)&&typeof row.detail==='string'&&row.detail.length>0&&row.detail.length<=420&&row.detail===row.detail.trim()&&!privateContextText(row.detail))&&new Set(rows.map(row=>row.kind)).size===rows.length;}
