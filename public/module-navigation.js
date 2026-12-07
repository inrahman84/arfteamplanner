// Central module catalogue. Add newly released modules to this registry.
export const APP_MODULES=[
 {key:'planner',label:'WorkFlow Planner',href:'/',icon:'▦'},
 {key:'media',label:'ARF Media Hub',href:'/media-hub.html',icon:'◉'},
 {key:'petty_cash',label:'Petty Cash Management',href:'/petty-cash.html',icon:'▤'}
];
export function moduleChoices(allowed=[],current=''){
 const set=new Set(allowed);
 return APP_MODULES.filter(item=>set.has(item.key)&&item.key!==current);
}
export function moduleOptions(allowed,current=''){
 return moduleChoices(allowed,current).map(item=>
  '<option value="'+item.href+'">'+item.label+'</option>').join('');
}
