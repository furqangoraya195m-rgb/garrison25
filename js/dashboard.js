/* Data-driven dashboard. All figures are calculated from the local IndexedDB stores. */
const DASH_MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const dashEsc = value => SMS.esc(value == null ? "" : value);
const dashPct = (n,d) => d ? Math.round((n/d)*100) : 0;
const dashAvg = rows => rows.length ? rows.reduce((sum,r)=>sum+Number(r.percentage || (Number(r.total)>0 ? Number(r.obtained)/Number(r.total)*100 : 0)),0)/rows.length : 0;
const dashYearOptions = rows => [...new Set([String(new Date().getFullYear()),...rows.map(r=>String(r.year||"")).filter(Boolean)])].sort((a,b)=>Number(b)-Number(a));

window.renderDashboard = async function(){
  const [teachers,students,teacherAttendance,studentAttendance,monthlyTests,examResults,fees] = await Promise.all([
    "teachers","students","teacherAttendance","studentAttendance","monthlyTests","examResults","feeCollection"
  ].map(store=>SchoolDB.all(store)));
  const now=new Date(), today=SMS.dateToday(), year=String(now.getFullYear());
  const classes=[...new Set(students.map(s=>String(s.class||"")).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const studentOptions=students.slice().sort((a,b)=>String(a.name||"").localeCompare(String(b.name||"")));
  const teacherOptions=teachers.slice().sort((a,b)=>String(a.name||"").localeCompare(String(b.name||"")));
  const years=dashYearOptions([...monthlyTests,...examResults,...fees]);
  window.__dashboardData={teachers,students,teacherAttendance,studentAttendance,monthlyTests,examResults,fees};
  return `
  <section class="dash-hero">
    <div><div class="dash-eyebrow">SCHOOL OVERVIEW</div><h1>Dashboard</h1><p>Attendance, monthly tests, examination performance and fee collection at a glance.</p></div>
    <div class="dash-live"><span class="dash-live-dot"></span> Live database summary</div>
  </section>
  <section class="dash-total-grid">
    <article class="dash-total-card teacher-total"><div class="dash-total-icon">♙</div><div><span>Total Teachers</span><strong>${teachers.length}</strong><small>Registered teachers</small></div></article>
    <article class="dash-total-card student-total"><div class="dash-total-icon">♧</div><div><span>Total Students</span><strong>${students.length}</strong><small>Registered students</small></div></article>
  </section>

  <section class="dash-panel">
    <div class="dash-section-head"><div><span class="dash-kicker">ATTENDANCE ANALYTICS</span><h2>Teachers &amp; Students Attendance</h2><p>Choose one date range for both attendance summaries.</p></div></div>
    <div class="dash-filter-row dash-date-filter"><label class="dash-filter"><span>From Date</span><input id="dashAttFrom" type="date" value="${now.getFullYear()}-01-01"></label><label class="dash-filter"><span>To Date</span><input id="dashAttTo" type="date" value="${today}"></label></div>
    <div class="dash-attendance-grid">
      <article class="dash-chart-card"><div class="dash-card-head"><div><h3>Teachers Attendance</h3><p>Filter by all teachers or one teacher</p></div></div>
        <label class="dash-filter"><span>Teacher</span><select id="dashTeacherFilter"><option value="all">All Teachers</option>${teacherOptions.map(t=>`<option value="${dashEsc(t.id)}">${dashEsc(t.name)}</option>`).join("")}</select></label>
        <div id="dashTeacherAttendance"></div>
      </article>
      <article class="dash-chart-card"><div class="dash-card-head"><div><h3>Students Attendance</h3><p>Filter by class or individual student</p></div></div>
        <div class="dash-filter-row"><label class="dash-filter"><span>Class</span><select id="dashStudentClass"><option value="all">All Classes</option>${classes.map(c=>`<option value="${dashEsc(c)}">${dashEsc(c)}</option>`).join("")}</select></label><label class="dash-filter"><span>Student</span><select id="dashStudentFilter"><option value="all">All Students</option>${studentOptions.map(s=>`<option value="${dashEsc(s.id)}">${dashEsc(s.name)} · ${dashEsc(s.rollNo||"")}</option>`).join("")}</select></label></div>
        <div id="dashStudentAttendance"></div>
      </article>
    </div>
  </section>

  <section class="dash-panel">
    <div class="dash-section-head"><div><span class="dash-kicker">ACADEMIC PERFORMANCE</span><h2>Monthly Tests Comparison</h2><p>Month-wise average percentage for the selected year and student group.</p></div></div>
    <div class="dash-filter-row"><label class="dash-filter"><span>Year</span><select id="dashMonthlyYear">${years.map(y=>`<option value="${dashEsc(y)}" ${y===year?'selected':''}>${dashEsc(y)}</option>`).join("")}</select></label><label class="dash-filter"><span>Class</span><select id="dashMonthlyClass"><option value="all">All Classes</option>${classes.map(c=>`<option value="${dashEsc(c)}">${dashEsc(c)}</option>`).join("")}</select></label><label class="dash-filter"><span>Student</span><select id="dashMonthlyStudent"><option value="all">All Students</option>${studentOptions.map(s=>`<option value="${dashEsc(String(s.class||"")+"::"+String(s.rollNo||""))}">${dashEsc(s.name)} · ${dashEsc(s.rollNo||"")}</option>`).join("")}</select></label></div>
    <div id="dashMonthlyChart"></div>
  </section>

  <section class="dash-panel">
    <div class="dash-section-head"><div><span class="dash-kicker">EXAMINATION OVERVIEW</span><h2>First Term, Mid Term &amp; Annual Comparison</h2><p>Compare examination performance by year, class and student.</p></div></div>
    <div class="dash-filter-row"><label class="dash-filter"><span>Year</span><select id="dashTermYear">${years.map(y=>`<option value="${dashEsc(y)}" ${y===year?'selected':''}>${dashEsc(y)}</option>`).join("")}</select></label><label class="dash-filter"><span>Class</span><select id="dashTermClass"><option value="all">All Classes</option>${classes.map(c=>`<option value="${dashEsc(c)}">${dashEsc(c)}</option>`).join("")}</select></label><label class="dash-filter"><span>Student</span><select id="dashTermStudent"><option value="all">All Students</option>${studentOptions.map(s=>`<option value="${dashEsc(String(s.class||"")+"::"+String(s.rollNo||""))}">${dashEsc(s.name)} · ${dashEsc(s.rollNo||"")}</option>`).join("")}</select></label></div>
    <div id="dashTermChart"></div>
  </section>

  <section class="dash-panel">
    <div class="dash-section-head"><div><span class="dash-kicker">FINANCE OVERVIEW</span><h2>Monthly Fee Collection</h2><p>Collected fee as a percentage of the total fee recorded for each month.</p></div></div>
    <div class="dash-filter-row"><label class="dash-filter"><span>Year</span><select id="dashFeeYear">${years.map(y=>`<option value="${dashEsc(y)}" ${y===year?'selected':''}>${dashEsc(y)}</option>`).join("")}</select></label><label class="dash-filter"><span>Month</span><select id="dashFeeMonth">${DASH_MONTHS.map((m,i)=>`<option value="${m}" ${i===now.getMonth()?'selected':''}>${m}</option>`).join("")}</select></label><label class="dash-filter"><span>Class</span><select id="dashFeeClass"><option value="all">All Classes</option>${classes.map(c=>`<option value="${dashEsc(c)}">${dashEsc(c)}</option>`).join("")}</select></label><label class="dash-filter"><span>Student</span><select id="dashFeeStudent"><option value="all">All Students</option>${studentOptions.map(s=>`<option value="${dashEsc(s.id)}">${dashEsc(s.name)} · ${dashEsc(s.rollNo||"")}</option>`).join("")}</select></label></div>
    <div id="dashFeeChart"></div>
  </section>`;
};

function dashAttendanceMarkup(rows){
  const total=rows.length,p=rows.filter(r=>String(r.status).toLowerCase()==="present").length,a=rows.filter(r=>String(r.status).toLowerCase()==="absent").length,l=rows.filter(r=>String(r.status).toLowerCase()==="leave").length;
  const pp=dashPct(p,total),ap=dashPct(a,total),lp=dashPct(l,total),angleP=total?p/total*100:0,angleA=total?(p+a)/total*100:0;
  return `<div class="dash-att-summary"><div class="dash-donut" style="--p:${angleP}%;--a:${angleA}%"><div class="dash-donut-center"><strong>${pp}%</strong><span>Present</span></div></div><div class="dash-legend"><div><i class="legend-present"></i><span>Present</span><b>${p} <small>${pp}%</small></b></div><div><i class="legend-absent"></i><span>Absent</span><b>${a} <small>${ap}%</small></b></div><div><i class="legend-leave"></i><span>Leave</span><b>${l} <small>${lp}%</small></b></div></div></div><div class="dash-att-foot"><span>Total attendance entries</span><strong>${total}</strong></div>`;
}
function dashBarChart(items,emptyText){
  const max=Math.max(100,...items.map(x=>x.value||0));
  if(!items.some(x=>x.count>0))return `<div class="dash-empty">${emptyText}</div>`;
  return `<div class="dash-bars">${items.map(x=>`<div class="dash-bar-item"><strong>${x.count?x.value.toFixed(1)+'%':'—'}</strong><div class="dash-bar-track"><div class="dash-bar-fill" style="height:${x.count?Math.max(3,(x.value/max)*100):2}%"></div></div><span>${dashEsc(x.label)}</span></div>`).join("")}</div>`;
}
function dashFeeMarkup(rows,selectedMonth){
  const monthRows=DASH_MONTHS.map(month=>{const data=rows.filter(r=>r.month===month),total=data.reduce((s,r)=>s+Number(r.totalFee||0),0),received=data.reduce((s,r)=>s+Number(r.received||0),0);return {label:month.slice(0,3),month,value:total?received/total*100:0,count:data.length,total,received};});
  const current=monthRows.find(x=>x.month===selectedMonth)||monthRows[0];
  const pending=Math.max(0,current.total-current.received);
  return `<div class="dash-fee-highlight"><div><span>${dashEsc(selectedMonth)} Collection</span><strong>${current.total?dashPct(current.received,current.total):0}%</strong><small>Rs. ${current.received.toLocaleString()} collected of Rs. ${current.total.toLocaleString()}</small></div><div class="dash-fee-pending"><span>Pending</span><strong>Rs. ${pending.toLocaleString()}</strong></div></div>${dashBarChart(monthRows,"No fee records are saved for this year and filter selection.")}`;
}

window.initDashboard=function(){
 const d=window.__dashboardData;if(!d)return;
 const $=id=>SMS.$("#"+id);
 const refreshAttendance=()=>{
  const from=$("dashAttFrom").value,to=$("dashAttTo").value;
  const inRange=r=>(!from||String(r.date||"")>=from)&&(!to||String(r.date||"")<=to);
  const teacherId=$("dashTeacherFilter").value;
  const t=d.teacherAttendance.filter(inRange).filter(r=>teacherId==="all"||String(r.personId)===teacherId);
  const cls=$("dashStudentClass").value,studentId=$("dashStudentFilter").value;
  const s=d.studentAttendance.filter(inRange).filter(r=>(cls==="all"||String(r.class||"")===cls)&&(studentId==="all"||String(r.personId)===studentId));
  $("dashTeacherAttendance").innerHTML=dashAttendanceMarkup(t);
  $("dashStudentAttendance").innerHTML=dashAttendanceMarkup(s);
 };
 const refreshMonthly=()=>{
  const year=$("dashMonthlyYear").value,cls=$("dashMonthlyClass").value,roll=$("dashMonthlyStudent").value;
  const [studentClass,studentRoll]=roll==="all"?[]:roll.split("::");
  const rows=d.monthlyTests.filter(r=>String(r.year)===year&&(cls==="all"||String(r.class||"")===cls)&&(roll==="all"||(String(r.class||"")===studentClass&&String(r.rollNo||"")===studentRoll)));
  const items=DASH_MONTHS.map(month=>{const group=rows.filter(r=>r.month===month);return {label:month.slice(0,3),value:Number(dashAvg(group).toFixed(1)),count:group.length};});
  $("dashMonthlyChart").innerHTML=`<div class="dash-chart-note">Average marks percentage · ${rows.length} result entries</div>${dashBarChart(items,"No monthly test results found for the selected filters.")}`;
 };
 const refreshTerms=()=>{
  const year=$("dashTermYear").value,cls=$("dashTermClass").value,roll=$("dashTermStudent").value;
  const [studentClass,studentRoll]=roll==="all"?[]:roll.split("::");
  const rows=d.examResults.filter(r=>String(r.year)===year&&(cls==="all"||String(r.class||"")===cls)&&(roll==="all"||(String(r.class||"")===studentClass&&String(r.rollNo||"")===studentRoll)));
  const names=["First Term","Mid Term","Annual"];
  const items=names.map(name=>{const group=rows.filter(r=>r.examType===name);return {label:name,value:Number(dashAvg(group).toFixed(1)),count:group.length};});
  $("dashTermChart").innerHTML=`<div class="dash-chart-note">Average examination percentage · ${rows.length} result entries</div>${dashBarChart(items,"No term or annual results found for the selected filters.")}`;
 };
 const refreshFees=()=>{
  const year=$("dashFeeYear").value,month=$("dashFeeMonth").value,cls=$("dashFeeClass").value,student=$("dashFeeStudent").value;
  const rows=d.fees.filter(r=>String(r.year)===year&&(cls==="all"||String(r.class||"")===cls)&&(student==="all"||String(r.studentId)===student));
  $("dashFeeChart").innerHTML=dashFeeMarkup(rows.filter(r=>DASH_MONTHS.includes(r.month)),month);
 };
 ["dashAttFrom","dashAttTo","dashTeacherFilter","dashStudentClass","dashStudentFilter"].forEach(id=>$(id).addEventListener("change",refreshAttendance));
 ["dashMonthlyYear","dashMonthlyClass","dashMonthlyStudent"].forEach(id=>$(id).addEventListener("change",refreshMonthly));
 ["dashTermYear","dashTermClass","dashTermStudent"].forEach(id=>$(id).addEventListener("change",refreshTerms));
 ["dashFeeYear","dashFeeMonth","dashFeeClass","dashFeeStudent"].forEach(id=>$(id).addEventListener("change",refreshFees));
 $("dashStudentClass").addEventListener("change",()=>{
  const cls=$("dashStudentClass").value,select=$("dashStudentFilter"),previous=select.value;
  const list=d.students.filter(s=>cls==="all"||String(s.class||"")===cls).sort((a,b)=>String(a.name||"").localeCompare(String(b.name||"")));
  select.innerHTML='<option value="all">All Students</option>'+list.map(s=>`<option value="${dashEsc(s.id)}">${dashEsc(s.name)} · ${dashEsc(s.rollNo||"")}</option>`).join("");
  if([...select.options].some(o=>o.value===previous))select.value=previous;
  refreshAttendance();
 });
 ["dashMonthlyClass","dashTermClass","dashFeeClass"].forEach(id=>$(id).addEventListener("change",()=>{
  const prefix=id.replace("Class",""),studentSelect=$(prefix+"Student"),cls=$(id).value,previous=studentSelect.value;
  const list=d.students.filter(s=>cls==="all"||String(s.class||"")===cls).sort((a,b)=>String(a.name||"").localeCompare(String(b.name||"")));
  const valueFor=s=>prefix==="dashFee"?s.id:String(s.class||"")+"::"+String(s.rollNo||"");
  studentSelect.innerHTML='<option value="all">All Students</option>'+list.map(s=>`<option value="${dashEsc(valueFor(s))}">${dashEsc(s.name)} · ${dashEsc(s.rollNo||"")}</option>`).join("");
  if([...studentSelect.options].some(o=>o.value===previous))studentSelect.value=previous;
  if(prefix==="dashMonthly")refreshMonthly();else if(prefix==="dashTerm")refreshTerms();else refreshFees();
 }));
 refreshAttendance();refreshMonthly();refreshTerms();refreshFees();
};
