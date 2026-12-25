(function(){
 const pages={
 dashboard:{title:"Dashboard",render:renderDashboard,init:initDashboard},
 teachers:{title:"Teacher Hiring",render:renderTeachers,init:()=>initTeachers()},
 students:{title:"Student Admission / Update",render:renderStudents,init:()=>initStudents()},
 "fee-collection":{title:"Fee Collection",render:renderFeeCollection,init:initFeeCollection},
 subjects:{title:"Add Subjects",render:renderSubjects,init:()=>initAcademics("subjects")},
 planner:{title:"Lesson Planner",render:renderPlanner,init:()=>initAcademics("planner")},
 "teacher-attendance":{title:"Teachers Attendance",render:()=>renderAttendance("teacher-attendance"),init:()=>initAttendance("teacher-attendance")},
 "student-attendance":{title:"Students Attendance",render:()=>renderAttendance("student-attendance"),init:()=>initAttendance("student-attendance")},
 "monthly-tests":{title:"Monthly Tests",render:renderMonthlyTests,init:()=>initExams("monthly-tests")},
 "exam-results":{title:"Term / Annual Results",render:renderExamResults,init:()=>initExams("exam-results")},
 reports:{title:"Attendance Reports",render:renderReports,init:initReports},
 "result-cards":{title:"Result Cards",render:renderResultCards,init:initResultCards}
 };
 async function navigate(name){const page=pages[name]||pages.dashboard;document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===name));SMS.$("#pageTitle").textContent=page.title;SMS.$("#pageContent").innerHTML=await page.render();if(page.init)await page.init();history.replaceState(null,"","#"+name);document.querySelector(".sidebar").classList.remove("open");}
 SMS.navigate=navigate;
 document.addEventListener("click",async e=>{
  const upload=e.target.closest("[data-upload-store]");
  const download=e.target.closest("[data-download-store]");
  const btn=upload||download;
  if(!btn)return;
  const store=btn.dataset.uploadStore||btn.dataset.downloadStore;
  const label=btn.dataset.label||store;
  const isUpload=!!upload;
  if(!confirm((isUpload?"Upload/update":"Download/update local records from")+" only "+label+"?"))return;
  btn.disabled=true;
  const oldText=btn.textContent;
  btn.textContent=isUpload?"Uploading...":"Downloading...";
  try{
   if(isUpload){const r=await SchoolCloudSync.uploadStore(store);SMS.toast(label+" upload complete. New: "+r.inserted+", Updated: "+r.updated+", Unchanged: "+r.ignored);}
   else{const r=await SchoolCloudSync.downloadStore(store);SMS.toast(label+" download complete. Received: "+r.received+", Local updated: "+r.updatedLocal+", Newer local kept: "+r.retainedLocal);await SMS.navigate(location.hash.slice(1)||"dashboard");}
  }catch(err){SMS.toast((isUpload?"Upload":"Download")+" failed: "+err.message);}
  finally{btn.disabled=false;btn.textContent=oldText;}
 });
 document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
 SMS.$("#menuToggle").onclick=()=>SMS.$("#sidebar").classList.toggle("open");
 SMS.$("#backupBtn").onclick=async()=>{const data=await SchoolDB.exportAll(),blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="school-management-backup-"+SMS.dateToday()+".json";a.click();URL.revokeObjectURL(url);SMS.toast("Backup exported");};
 SMS.$("#restoreInput").onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(confirm("Import backup? Existing records with matching IDs will be updated.")){await SchoolDB.importAll(data);SMS.toast("Backup imported");navigate("dashboard");}}catch(err){SMS.toast("Invalid backup file");}e.target.value="";};
 SchoolDB.ready().then(()=>{SMS.$("#dbStatus").textContent="Offline database ready";navigate(location.hash.slice(1)||"dashboard");}).catch(err=>{SMS.$("#dbStatus").textContent="Database error";SMS.toast(err.message);});
})();