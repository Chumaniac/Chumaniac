import * as echarts from 'echarts/core';
import { LineChart, HeatmapChart, ScatterChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, AriaComponent, VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
echarts.use([LineChart,HeatmapChart,ScatterChart, GridComponent, TooltipComponent, AriaComponent, VisualMapComponent, CanvasRenderer]);
const $=id=>document.getElementById(id);
const themeStyle=getComputedStyle(document.documentElement);
const chartInk=themeStyle.getPropertyValue('--chart-ink').trim();
const chartText=themeStyle.getPropertyValue('--muted-foreground').trim();
const chartLine=themeStyle.getPropertyValue('--border').trim();
echarts.registerTheme('marine-light',{color:[chartInk],backgroundColor:'transparent',textStyle:{fontFamily:themeStyle.fontFamily,color:themeStyle.getPropertyValue('--muted-foreground').trim()},animation:false,tooltip:{backgroundColor:themeStyle.getPropertyValue('--card').trim(),borderColor:chartLine,textStyle:{color:themeStyle.getPropertyValue('--foreground').trim()}},categoryAxis:{axisLine:{lineStyle:{color:chartLine}},axisLabel:{color:chartText},nameTextStyle:{color:chartText},axisTick:{show:false}},valueAxis:{splitLine:{lineStyle:{color:chartLine}},axisLabel:{color:chartText},nameTextStyle:{color:chartText},axisLine:{show:false}}});

const ids=['chart','heatmap','geography'];
function instances(){return ids.map(id=>echarts.getInstanceByDom($(id)));}
export function clear(){instances().forEach(view=>view?.clear());}
export function resize(){instances().forEach(view=>view?.resize());}
export function dispose(){instances().forEach(view=>view?.dispose());}
export function render({data,heat,sites,minutes,visible,points}){
 const [chart,heatmap,geography]=instances().map((view,i)=>view||echarts.init($(ids[i]),'marine-light'));
 const heatPoints=visible.map(r=>[minutes.indexOf(r.minute),sites.indexOf(r.siteId),r.count]);
 chart.setOption({aria:{enabled:true},grid:{left:40,right:15,bottom:30,top:20},tooltip:{trigger:'axis'},xAxis:{type:'category',data:data.series.map(r=>r.minute.slice(11))},yAxis:{type:'value',minInterval:1},series:[{type:'line',data:data.series.map(r=>r.count),showSymbol:data.series.length===1,symbolSize:7,sampling:'lttb',lineStyle:{color:chartInk,width:2},areaStyle:{color:chartInk,opacity:.08}}]},{notMerge:true});
 heatmap.setOption({aria:{enabled:true},tooltip:{},grid:{left:110,right:15,bottom:65,top:10},xAxis:{type:'category',data:minutes.map(m=>m.slice(11))},yAxis:{type:'category',data:sites,axisLabel:{width:90,overflow:'truncate'}},visualMap:{min:0,max:Math.max(1,...heat.map(r=>r.count)),orient:'horizontal',left:'center',bottom:0,textStyle:{color:chartText},inRange:{color:['#152b3a','#245365','#347b80']}},series:[{type:'heatmap',data:heatPoints,label:{show:true,color:'#f0f7f7',formatter:({value})=>String(value[2])}}]},{notMerge:true});
 geography.setOption({aria:{enabled:true},tooltip:{},grid:{left:45,right:20,bottom:40,top:20},xAxis:{name:'经度',type:'value',min:-180,max:180},yAxis:{name:'纬度',type:'value',min:-90,max:90},series:[{type:'scatter',data:points.map(p=>({name:p.siteId,value:[p.longitude,p.latitude,p.count]})),symbolSize:12,itemStyle:{color:chartInk}}]},{notMerge:true});
}
