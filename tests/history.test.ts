import { expect, test } from 'vitest';
import { breakdown, emptyData, loadData, parseData, saveData, sessions, summarize, type Attempt } from '../src/domain/history';

const base: Attempt = {id:'a',sessionId:'one',timestamp:100,mode:'interval',answer:'3',guess:'3',instrument:'piano',presentation:'ascending'};

test('storage round-trip preserves settings and answer records',()=>{
  let saved='';
  const record={...emptyData(),attempts:[base]};
  saveData({setItem:(_,v)=>{saved=v}},record);
  expect(loadData({getItem:()=>saved})).toEqual({data:record,error:null});
});

test('corrupt data is reported; invalid settings and records are removed',()=>{
  expect(loadData({getItem:()=>'{invalid'}).error).not.toBeNull();
  expect(()=>parseData(JSON.stringify({version:2,attempts:[]}))).toThrow();
  const result=parseData(JSON.stringify({version:1,settings:{intervalIds:['garbage','3'],volume:200},attempts:[base,{}, {...base,answer:'fake'}]}));
  expect(result.settings.intervalIds).toEqual(['3']);
  expect(result.settings.volume).toBe(100);
  expect(result.attempts).toEqual([base]);
});

test('attempts, scores and breakdown are computed correctly including empty data',()=>{
  const attempts=[base,{...base,id:'b',guess:'4'},{...base,id:'c',answer:'7',guess:'7'}];
  expect(summarize([])).toEqual({total:0,correct:0,accuracy:null});
  expect(summarize(attempts)).toEqual({total:3,correct:2,accuracy:67});
  expect(breakdown('interval',attempts).find(r=>r.id==='3')?.accuracy).toBe(50);
  expect(breakdown('chord',attempts).every(r=>r.total===0)).toBe(true);
});

test('sessions aggregate answers and sort latest first',()=>{
  const grouped=sessions([base,{...base,id:'b',guess:'4',timestamp:200},{...base,id:'c',sessionId:'two',timestamp:300}]);
  expect(grouped.map(g=>g.id)).toEqual(['two','one']);
  expect(grouped[1]).toMatchObject({total:2,correct:1,accuracy:50,timestamp:200});
});
