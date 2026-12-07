import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/app.css',import.meta.url),'utf8');

test('Calendar uses complete Indonesian weekday names in Month, Week, Year without altering compact planner day labels',()=>{
 assert.match(app,/const CALENDAR_WEEKDAYS=\['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'\]/);
 assert.equal(app.match(/CALENDAR_WEEKDAYS\.map\(\(w,i\)=>/g)?.length,2);
 assert.match(app,/\$\{CALENDAR_WEEKDAYS\[i\]\}/);
 assert.match(app,/WEEKDAYS\.map\(x=>`<div class="mini-day-name">/);
});

test('Sunday is marked consistently across month cells, week headers and calendar headers',()=>{
 assert.match(app,/d\.getDay\(\)===0\?'is-sunday'/);
 assert.match(app,/i===6\?'is-sunday'/);
 assert.match(css,/\.cal-weekday\.is-sunday\{color:#b4232f/);
 assert.match(css,/\.cal-cell\.is-sunday:not\(\.today\)/);
 assert.match(css,/\.week-head\.is-sunday/);
});

test('Today has a fully filled green square without a separate green date circle',()=>{
 assert.match(css,/\.calendar-grid \.cal-cell\.today,\.calendar-grid \.cal-cell\.today\.other/);
 assert.match(css,/background:#087a45!important/);
 assert.match(css,/\.cal-cell\.today \.cal-date\{width:100%;height:auto/);
 assert.match(css,/background:transparent!important;border-radius:0!important/);
 assert.match(css,/\.cal-cell\.today \.cal-more\{color:#fff/);
});

test('Weekday header occupies compact fixed-height first row with equal-width columns',()=>{
 assert.match(css,/\.calendar-grid:not\(\.year-grid\)\{grid-template-rows:36px;grid-auto-rows:124px\}/);
 assert.match(css,/\.year-grid\{grid-template-rows:28px;grid-auto-rows:30px\}/);
 assert.match(css,/grid-template-columns:repeat\(7,minmax\(0,1fr\)\)/);
});
