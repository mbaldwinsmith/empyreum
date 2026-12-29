import {expect,it} from 'vitest'
import {editorial,writer,presentConnection,presentHistory,figureName} from '../src/saints'
import {findPeople,people} from '../src/figures'
import {seriesId} from '../src/writing-sky'
import type {Archive} from '../src/history'
import type {Connection} from '../src/connections'

it('keeps devotional figure names separate from literal matches and divine names',()=>{
  expect(people.get('mary')!.name).toBe('The Blessed Virgin Mary')
  expect(people.get('magdalene')!.name).toBe('St Mary Magdalene')
  expect(people.get('peter')!.name).toBe('St Simon Peter')
  expect(people.get('gabriel')!.name).toBe('St Gabriel')
  expect(people.get('judas')!.name).toBe('Judas Iscariot')
  expect(figureName('name/john','John')).toBe('John')
  expect([...people.values()].filter(p=>p.name.startsWith('St '))).toHaveLength(44)
  for(const q of ['Peter','St. Peter','Saint Peter','St Simon Peter'])expect(findPeople(q)[0]!.id).toBe('peter')
  for(const q of ['Mary','The Virgin Mary','Our Lady','St Mary'])expect(findPeople(q)[0]!.id).toBe('mary')
})

it('distinguishes people, books, types, quotations and namesakes',()=>{
  const cases=[
    ['Here is the Virgin Mary','Here is the Blessed Virgin Mary'],
    ['John sees Mary in John 1:1','St John sees St Mary in John 1:1'],
    ['John Mark and Paul','St John Mark and St Paul'],
    ['David’s dance echoed in John’s leap','St David’s dance echoed in St John’s leap'],
    ['New Eve · The New Adam · the last Adam · Nativity Eve','New Eve · The New Adam · the last Adam · Nativity Eve'],
    ['1 John 2:1 · 2 Peter 1:4 · 1 Samuel 3 · Isaiah 7:14','1 John 2:1 · 2 Peter 1:4 · 1 Samuel 3 · Isaiah 7:14'],
    ['“Mary and Joseph” · Mary H. Allies · John Gibb','“Mary and Joseph” · Mary H. Allies · John Gibb'],
    ['Saul praying · disobedient Saul','St Saul praying · disobedient Saul'],
    ['Benedict XVI · Origen · Tertullian · Pseudo-Basil','Benedict XVI · Origen · Tertullian · Pseudo-Basil']
  ]
  for(const [source,result] of cases){
    expect(editorial(source!)).toBe(result)
    expect(editorial(result!)).toBe(result)
  }
})

it('keeps authorship qualifications, stable keys, verbatim paragraphs and study routes',()=>{
  expect(writer('Attributed to Athanasius')).toBe('Attributed to St Athanasius')
  expect(writer('Pseudo-Augustine · Jerome · Isaac of Nineveh')).toBe('Pseudo-Augustine · St Jerome · St Isaac of Nineveh')
  const data={periods:[{kind:'reception',name:'John Chrysostom · On John'}],
    units:[{period:0,title:'On John',paragraphs:['John and Peter']}]} as Archive
  const id=seriesId(data,data.units[0]!)
  presentHistory(data)
  expect(data.periods[0]!.name).toBe('St John Chrysostom · On John')
  expect(seriesId(data,data.units[0]!)).toBe(id)
  expect(data.units[0]!.paragraphs).toEqual(['John and Peter'])
  const c:Connection={id:'example',revision:'1',kind:'fathers',category:'Reading',source:'',see:[],words:[],title:'John of Damascus',group:'Mary and the Ark',claim:'John sees the Ark.',
    citation:'John of Damascus · On the Assumption · Mary H. Allies',passages:[['John 1:1','#v1/test',[]]]}
  presentConnection(c)
  expect(c.citation).toBe('St John of Damascus · On the Assumption · Mary H. Allies')
  expect(c.passages[0]!.slice(0,2)).toEqual(['John 1:1','#v1/test'])
})

it('preserves the exact prose and figurative names supplied with a reflection',()=>{
  const c:Connection={id:'trial',revision:'1',kind:'fathers',category:'Allusion',
    source:'',see:[],words:[],passages:[],group:'Study',citation:'St Andrew of Crete',
    title:'Eve in a thought',claim:'The singer sees an inward Eve.',reflection:'Where can I pause?'}
  const before={...c}
  presentConnection(c)
  expect(c).toEqual(before)
})
