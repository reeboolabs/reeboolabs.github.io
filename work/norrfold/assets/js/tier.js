(function(d,w){var e=d.documentElement,m=/[?&]tier=(full|lite|static)\b/.exec(location.search),c=navigator.connection,t;
e.classList.add('js');
t=matchMedia('(prefers-reduced-motion: reduce)').matches?'static':m?m[1]:(!w.WebGL2RenderingContext||(c&&c.saveData))?'static':(matchMedia('(pointer: coarse)').matches||innerWidth<820)?'lite':'full';
e.dataset.tier=t;if(m)e.dataset.forced='1';
if(t!=='static'){e.classList.add('live');setTimeout(function(){if(!e.classList.contains('gl')&&!w.nfAlive){e.classList.remove('live');e.dataset.tier='static'}},9000)}
})(document,window);
