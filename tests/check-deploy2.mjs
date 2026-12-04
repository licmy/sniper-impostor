const r = await fetch("https://bucolic-smakager-dcaf94.netlify.app/");
console.log("status", r.status);
console.log("headers", JSON.stringify([...r.headers].filter(([k]) => /www-auth|set-cookie|location/i.test(k))));
console.log((await r.text()).slice(0, 1200));
