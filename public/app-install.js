(() => {
  const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  let promptEvent=null;
  const button=()=>document.getElementById('install-native');
  const status=()=>document.getElementById('install-status');
  function render(message){
    if(button())button().hidden=!promptEvent||standalone();
    if(status())status().textContent=message||(standalone()?'You opened LuminaNexus as an installed web app.':'Use the browser instructions below. If a compatible browser offers installation, a button appears here.');
  }
  window.addEventListener('beforeinstallprompt',event=>{
    if(!button())return; // Other pages keep the browser's normal install behavior.
    event.preventDefault();promptEvent=event;render('Your browser offers installation. Choose Install LuminaNexus to continue.');
  });
  window.addEventListener('appinstalled',()=>{promptEvent=null;render('Your browser reports that LuminaNexus was installed.');});
  const init=()=>{
    render();
    button()?.addEventListener('click',async()=>{
      const event=promptEvent;if(!event)return;promptEvent=null;render('Opening your browser’s installation prompt…');
      try{await event.prompt();const choice=await event.userChoice;render(choice.outcome==='accepted'?'Installation accepted in your browser. Check your home screen or app list.':'Installation was dismissed. You can still use LuminaNexus normally.');}
      catch{render('Installation could not be opened. Use the browser instructions below.');}
    });
    if('serviceWorker' in navigator&&window.isSecureContext){
      navigator.serviceWorker.register('/app-sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{
        // Browser support varies; the ordinary website and manual instructions remain usable.
      });
    }
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
