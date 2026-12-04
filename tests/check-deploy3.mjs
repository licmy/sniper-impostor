const r = await fetch("https://bucolic-smakager-dcaf94.netlify.app/");
const html = await r.text();
const m = html.match(/<form[^>]*>[\s\S]*?<\/form>/i);
console.log("form:", m ? m[0].slice(0, 800) : "none");
const inputs = [...html.matchAll(/<input[^>]*>/gi)].map(x => x[0]);
console.log("inputs:", JSON.stringify(inputs));
const action = html.match(/action="([^"]+)"/i);
console.log("action:", action ? action[1] : "none");
