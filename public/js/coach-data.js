// USDA FoodData Central: per 100 g edible portion. Sources include SR Legacy and survey entries.
export const foods=[
 [169757,'White rice · cooked',130,2.69,28.17,.28,['cooked rice','white rice cooked']],
 [171477,'Chicken breast · roasted',165,31.02,0,3.57,['roasted chicken breast','cooked chicken breast']],
 [172421,'Lentils · boiled, plain',116,9.02,20.13,.38,['boiled lentils','cooked lentils']],
 [173904,'Oats · dry',379,13.15,67.7,6.52,['dry oats','rolled oats']],
 [170903,'Greek yogurt · plain low-fat',73,9.95,3.94,1.92,['low fat greek yogurt','plain low fat greek yogurt']],
 [173944,'Banana · raw',89,1.09,22.84,.33,['banana','raw banana']],
 [173424,'Egg · hard-boiled',155,12.58,1.12,10.61,['boiled egg','hard boiled egg']],
 [173800,'Chickpeas · canned, drained',139,7.05,22.53,2.77,['drained chickpeas','canned chickpeas drained']],
 [171413,'Olive oil',884,0,0,100,['olive oil']],
 [172475,'Tofu · firm, raw, calcium-set',144,17.27,2.78,8.72,['raw firm tofu']],
 [171267,'Milk · 2% fat',50,3.3,4.8,1.98,['2% milk','milk 2%']],
 [170427,'Green bell pepper · raw',20,.86,4.64,.17,['raw green bell pepper']],
 [170393,'Carrot · raw',41,.93,9.58,.24,['raw carrot','raw carrots']]
 ,[171844,'Roti / chapati · plain commercial reference',297,11.2,46.4,7.45,['roti','rotis','roties','chapati','chapatis','chapatti','chapattis']],
 [2707451,'Soya chunks · dry textured vegetable protein reference',366,51.1,32.9,3.33,['dry soya chunks','dry soy chunks','dry textured vegetable protein','dry tvp']],
 [2706538,'Chicken biryani · USDA survey recipe reference',104,7.15,13.55,2.38,['chicken biryani','biryani with chicken']]
];
export const phase={cut:'Cut',maintain:'Maintain',gain:'Gain',performance:'Performance / no weight goal'};
export const activity={low:[1.2,'Mostly seated'],light:[1.375,'Lightly active'],moderate:[1.55,'Moderately active'],high:[1.725,'Very active']};
export const program={
 gym:[['Leg press','Dumbbell bench press','Seated cable row','Dumbbell Romanian deadlift'],['Goblet squat','Dumbbell shoulder press','Lat pulldown','Hip thrust']],
 db:[['Goblet squat','Dumbbell floor press','Supported dumbbell row','Dumbbell Romanian deadlift'],['Reverse lunge','Dumbbell shoulder press','Supported dumbbell row','Glute bridge']],
 body:[['Chair sit-to-stand','Wall push-up','Standing shoulder-blade squeeze','Bodyweight hip hinge'],['Supported split squat','Counter push-up','Prone W raise','Glute bridge']]
};
export function targets(a){
 if(!a||a.guard||a.mode==='track'||!a.age||!a.weight||!a.height||!['m','f'].includes(a.coeff)||!activity[a.activity])return null;
 const bmi=a.weight/(a.height/100)**2;
 if(a.age<19||a.age>78||bmi<18.5||bmi>=40||(bmi<20&&a.phase==='cut'))return null;
 const rest=10*a.weight+6.25*a.height-5*a.age+(a.coeff==='m'?5:-161);
 const maintenance=Math.round(rest*activity[a.activity][0]/25)*25;
 const kcal=Math.round(maintenance*(a.phase==='cut'?.90:a.phase==='gain'?1.05:1)/25)*25;
 // Conservative exclusion gate for the prototype, not a universal safe floor.
 if(kcal<1500||kcal<rest||kcal>4500)return null;
 const protein=Math.round(a.weight*(a.training==='strength'?1.6:a.training==='endurance'?1.4:1.2)/5)*5;
 return {kcal,protein,maintenance};
}
