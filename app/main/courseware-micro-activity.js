(function () {
  if (window.parent === window) return;
  let lastSent = -Infinity, timer;
  function report(event) {
    if (event.type==='keydown' && event.key!=='Enter')return;
    if (!event.isTrusted || event.target?.closest?.('[data-cq-embedded-help]')) return;
    const kind = event.type === 'input' ? 'interactive_input'
      : ['pointerdown','keydown','submit'].includes(event.type) ? 'interactive_click' : 'interactive_scroll';
    const send = () => {
      lastSent = performance.now();
      window.parent.postMessage({type:'cq:courseware-activity',kind}, '*');
    };
    clearTimeout(timer);
    const delay = 750 - (performance.now() - lastSent);
    if (delay <= 0 || kind==='interactive_click') send();
    else timer = setTimeout(send,delay);
  }
  for (const type of ['input','scroll','wheel','pointerdown','keydown','submit'])
    document.addEventListener(type,report,{capture:true,passive:true});
})();
