(function(){
  const form=document.getElementById('loginForm');
  const screen=document.getElementById('loginScreen');
  const shell=document.getElementById('appShell');
  const error=document.getElementById('loginError');
  form.addEventListener('submit',async function(e){
    e.preventDefault(); error.textContent='';
    const button=document.getElementById('loginSubmit'); button.disabled=true; button.textContent='Verifying...';
    try{
      await SchoolCloudSync.login(document.getElementById('loginUsername').value,document.getElementById('loginPin').value);
      document.getElementById('loginPin').value='';
      screen.style.display='none'; shell.style.display='';
    }catch(err){error.textContent=err.message||'Login failed.';}
    finally{button.disabled=false;button.textContent='Login';}
  });
})();
