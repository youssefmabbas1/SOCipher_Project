// One presentation for the SQL-backed daily arrival series in the analyst dashboards.
(function () {
  'use strict';
  class AlertDayChart {
    constructor(host, caption) {
      this.host=host;
      this.caption=caption;
      this.days=null;
    }
    render(days) {
      const {bins,caption}=window.SOCStore.alertSeries(days);
      const max=Math.max(4,Math.ceil(Math.max(0,...bins.map(bin=>bin.count))/4)*4);
      const grid=[max,max*.75,max*.5,max*.25,0];
      const scroll=this.host.scrollLeft;
      const samePeriod=this.days===days;
      this.days=days;
      this.caption.textContent=caption;
      this.host.classList.toggle('vx-chart-scroll',days>7);
      this.host.setAttribute('aria-label','Security alerts by day: '+bins.map(bin=>bin.date+', '+bin.count).join('; '));
      // Dates and counts are server-generated ISO calendar keys and nonnegative integers.
      this.host.innerHTML='<div class="vx-chart-ticks">'+grid.map(value=>'<span>'+value+'</span>').join('')+
        '</div><div class="vx-chart-plot" style="--chart-min-width:'+Math.max(0,bins.length*48)+'px"><div class="vx-chart-grid">'+grid.map(()=>'<i></i>').join('')+
        '</div><div class="vx-chart-columns">'+bins.map(bin=>{
          const description=bin.date+' · '+bin.count+' '+(bin.count===1?'alert':'alerts');
          return '<div class="vx-chart-column" tabindex="0" aria-label="'+description+'" title="'+description+'"><span class="vx-chart-tooltip">'+bin.label+' · '+bin.count+'</span><div class="vx-chart-column-body"><span class="vx-chart-bar'+(bin.count?'':' vx-chart-zero')+'" style="--bar-height:'+bin.count/max*100+'%"></span></div><span class="vx-chart-day">'+bin.label+'</span></div>';
        }).join('')+'</div></div>';
      this.host.scrollLeft=samePeriod?scroll:this.host.scrollWidth;
    }
  }
  window.SOCAlertDayChart=AlertDayChart;
})();
