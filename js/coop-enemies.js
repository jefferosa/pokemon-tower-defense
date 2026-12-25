/* Monstros e chefes dos andares do Cooperativo: elenco de chefes
   que rotaciona por andar e tipos que liberam conforme o andar
   sobe. As ondas em si são montadas em js/coop.js (seed da dupla). */

var COOP_BOSSES=[
  {name:"Pidgeot Selvagem",dex:18,type:"plant"},
  {name:"Gyarados Furioso",dex:130,type:"water"},
  {name:"Onix Gigante",dex:95,type:"rock"},
  {name:"Charizard Selvagem",dex:6,type:"fire"},
  {name:"Zapdos",dex:145,type:"electric"},
  {name:"Articuno",dex:144,type:"ice"},
  {name:"Muk Tóxico",dex:89,type:"poison"},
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
