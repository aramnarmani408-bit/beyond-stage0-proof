var D37_VIEW = "home";
var _d37SP = null;
function d37IsMobile(){var w=document.documentElement&&document.documentElement.clientWidth;if(typeof w==="number"&&w>0)return w<=768;return true;}
function d37ConnState(){if(typeof navigator!=="undefined"&&navigator.onLine===false)return "offline";if(typeof gatewayState==="undefined"||gatewayState.status==="connecting")return "checking";if(gatewayState.status==="online")return "online";return "service_unavailable";}
function d37SyncFromPanel(name){if(name==="profile")D37_VIEW="profile";else if(name==="school")D37_VIEW="conversation";else D37_VIEW=(typeof AppState!=="undefined"&&AppState.messages&&AppState.messages.length>0)?"conversation":"home";}
function d37ApplyView(){
  var hist=d37El("d37History"),home=d37El("d37Home");
  if(hist&&hist.classList)hist.classList.toggle("open",D37_VIEW==="history");
  if(home)home.style.display=(D37_VIEW==="home")?"":"none";
  if(D37_VIEW==="history")["chatPanel","schoolPanel","profilePanel"].forEach(function(id){var p=d37El(id);if(p)p.style.display="none";});
  try{document.body.classList.toggle("d37-conv",D37_VIEW==="conversation");}catch(e){}
  var d=d37El("drawer");
  if(d&&d.classList&&d37IsMobile())d.classList.remove("open");
  if(typeof neonNavBtns!=="undefined")Object.keys(neonNavBtns).forEach(function(k){var b=neonNavBtns[k];if(b&&b.classList)b.classList.toggle("on",(D37_VIEW==="history"&&k==="history")||(D37_VIEW==="profile"&&k==="profile")||((D37_VIEW==="home"||D37_VIEW==="conversation")&&k==="chat"));});
}
function d37RenderHistory(){
  var ul=d37El("d37HistoryList");
  if(!ul)return;
  while(ul.firstChild)ul.removeChild(ul.firstChild);
  if(typeof chatListRows!=="function"||typeof chatRowEl!=="function")return;
  var rows=chatListRows(),grp="";
  for(var i=0;i<rows.length;i++){
    var c=rows[i],g=c.pinned?"پن شوي":(typeof chatGroupOf==="function"?chatGroupOf(c.updated||0):"");
    if(g!==grp){grp=g;var h=document.createElement("li");h.className="grp";h.textContent=g;ul.appendChild(h);}
    var r=chatRowEl(c);
    r.addEventListener("click",function(){d37HideHistory();});
    ul.appendChild(r);
  }
}
function d37ShowHistory(){D37_VIEW="history";d37RenderHistory();d37ApplyView();}
function d37HideHistory(){if(_d37SP)_d37SP("chat");d37SyncFromPanel("chat");d37ApplyView();}
function d37Wrap(){
  if(typeof showPanel==="function"&&!showPanel._d37){_d37SP=showPanel;showPanel=function(n){var r=_d37SP(n);d37SyncFromPanel(n);d37ApplyView();return r;};showPanel._d37=true;}
  if(typeof goView==="function"&&!goView._d37){var _g=goView;goView=function(name){if(name==="history"&&d37IsMobile()){d37ShowHistory();return;}var r=_g(name);d37SyncFromPanel(name==="profile"?"profile":"chat");d37ApplyView();return r;};goView._d37=true;}
  if(typeof newChat==="function"&&!newChat._d37){var _n=newChat;newChat=function(){var r=_n();if(!AppState.messages||AppState.messages.length===0){if(D37_VIEW==="history"&&_d37SP)_d37SP("chat");d37SyncFromPanel("chat");d37ApplyView();}return r;};newChat._d37=true;}
  if(typeof renderChatList==="function"&&!renderChatList._d37){var _r=renderChatList;renderChatList=function(){var r=_r();if(D37_VIEW==="history")d37RenderHistory();else if(D37_VIEW!=="profile"){d37SyncFromPanel("chat");d37ApplyView();}return r;};renderChatList._d37=true;}
  if(typeof addMessage==="function"&&!addMessage._d37){var _a=addMessage;addMessage=function(t,w){d37HideThinking();d37QuickClear();return _a(t,w);};addMessage._d37=true;}
  if(typeof setAction==="function"&&!setAction._d37){var _s=setAction;setAction=function(t){var r=_s(t);if(t==="فکر کوم..."||t==="ځواب ورکوم")d37ShowThinking(t);else d37HideThinking();return r;};setAction._d37=true;}
}
function d37Init(){
  d37InjectStyle();d37BuildHome();d37BuildQuick();d37BuildTools();d37TidyComposer();d37BuildHistory();d37Wrap();
  if(typeof AppState!=="undefined"&&AppState.messages&&AppState.messages.length>0)D37_VIEW="conversation";
  d37ApplyView();
  var ia=d37El("inputArea");
  if(ia&&typeof MutationObserver!=="undefined"){try{new MutationObserver(function(){d37TidyComposer();}).observe(ia,{childList:true});}catch(e){}}
  var inp=d37El("askInput");
  if(inp&&!inp._d37){
    inp._d37=true;
    inp.addEventListener("input",function(){
      try{inp.style.height="auto";var h=inp.scrollHeight||44;inp.style.height=Math.min(h,132)+"px";}catch(e){}
      if(inp._d37Quick&&inp.value.indexOf(inp._d37Starter||" ")!==0){inp._d37Quick="";d37QuickClear();}
    });
  }
}
d37Init();
