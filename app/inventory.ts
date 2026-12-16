export const layouts = {
  studio: {name:'Cove Studio',beds:0,baths:1,area:550,dots:[[32,60],[69,44],[73,72]]},
  marina: {name:'Marina Suite',beds:1,baths:1,area:920,dots:[[34,40],[74,38],[76,72]]},
  duo: {name:'Bay Residence',beds:2,baths:2,area:1450,dots:[[50,45],[19,45],[14,76],[81,45],[86,76]]},
  trio: {name:'Sky Residence',beds:3,baths:3,area:2200,dots:[[56,43],[85,42],[87,77],[14,42],[12,77],[31,42],[34,77]]},
  pent: {name:'Penthouse',beds:4,baths:4,area:6500,dots:[[50,40],[86,39],[89,79],[86,64],[71,79],[14,39],[11,79],[14,64],[29,79]]}
}
export type Layout = keyof typeof layouts
export function details(layout:Layout){
  const spec=layouts[layout]
  const bedrooms=spec.beds ? spec.beds+' bedroom'+(spec.beds>1?'s':'') : 'Studio'
  const plan=layout==='marina'?'/plan.webp':'/tour/'+layout+'-plan.webp'
  const photos=['living','bedroom','bath'].map((name,i)=>'/tour/'+(layout==='marina'?name:layout+'-'+i)+'.webp')
  const extra=spec.dots.slice(3).map((_,i)=>(i%2?'Bathroom ':'Bedroom ')+(2+Math.floor(i/2)))
  const panoramas=spec.dots.map((_,i)=>'/views/'+layout+(i?i%2?'-1':'-2':'')+'.webp')
  panoramas.push('/views/pool.webp')
  photos.push(...extra.map((_,i)=>photos[1+i%2]))
  return {...spec,bedrooms,plan,photos:[...photos,'/tour/pool.webp'],
    areaText:spec.area.toLocaleString('en-US')+' sq ft',
    panoramas,rooms:[layout==='pent'?'Grand salon':layout==='duo'?'Living & dining':'Living & kitchen',
      spec.beds?'Primary bedroom':'Sleeping area',spec.beds?'Primary bath':'Bathroom',...extra,'Infinity pool']}
}
export const inventory = Array.from({length:24}, (_, i) => {
  const level=24-i
  const layout:Layout=level<=5?'studio':level<=14?'marina':level<=18?'duo':level<=22?'trio':'pent'
  const price=level<=5?1100000+(level-1)*25000:level<=14?1850000+(level-1)*25000:
    level<=18?3200000+(level-15)*75000:level<=22?5100000+(level-19)*100000:14500000+(level-23)*1500000
  return {level,layout,price,available:![4,9,16,22].includes(level)}
})
export type Residence = typeof inventory[number]
export const formatPrice = (price:number) => 'AED ' + price.toLocaleString('en-US')
export const number = (level:number) => String(level).padStart(2,'0')

