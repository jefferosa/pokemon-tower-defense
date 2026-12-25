/* Monstros e chefes dos andares do Cooperativo: elenco do qual
   cada andar tira seu conjunto FIXO de chefes (determinístico em
   js/coop.js — mesmos chefes toda vez que abrir/jogar o andar,
   mostrados na sala) e tipos que liberam conforme o andar sobe.
   As ondas em si são montadas em js/coop.js (seed da dupla). */

var COOP_BOSSES=[
  {name:"Pidgeot Selvagem",dex:18,type:"flying"},
  {name:"Venusaur Ancião",dex:3,type:"plant"},
  {name:"Gyarados Furioso",dex:130,type:"water"},
  {name:"Onix Gigante",dex:95,type:"rock"},
  {name:"Gengar Sombrio",dex:94,type:"ghost"},
  {name:"Charizard Selvagem",dex:6,type:"fire"},
  {name:"Lapras Glacial",dex:131,type:"ice"},
  {name:"Snorlax Faminto",dex:143,type:"normal"},
  {name:"Muk Tóxico",dex:89,type:"poison"},
  {name:"Zapdos",dex:145,type:"electric"},
  {name:"Articuno",dex:144,type:"ice"},
  {name:"Dragonite Feroz",dex:149,type:"dragon"},
  {name:"Mewtwo",dex:150,type:"psychic"}
];

/* Tipos que aparecem conforme o andar avança (só Kanto). */
function coopEnemyTypes(step){
  var types=["plant","water","rock"];
  if(step>=4)types.push("fire","electric");
  if(step>=7)types.push("ice","poison");
  if(step>=11)types.push("ghost","psychic","dragon");
  return types;
}
