import { launchChromium, sleep } from "./cdp.mjs";
const HOST = "bucolic-smakager-dcaf94.netlify.app";
const { client, cleanup } = await launchChromium("D:\\软件\\网络工具\\CentBrowser\\chrome.exe", { headless: true, port: 9365, width: 1440, height: 900 });
try {
  await client.setViewport(1440, 900);
  await client.send("Network.enable");
  await client.send("Network.setCookie", {
    name: "e1c74283-636b-4100-ab13-27bfe2b87d0b",
    value: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJoYXNoIjoiaHVhbzFENFpZR2ROWkxCQ29IdTlBZEhvWFhTMlFrTEhDTV9fYVk4NkdqTT0iLCJzaXRlX2lkIjoiZTFjNzQyODMtNjM2Yi00MTAwLWFiMTMtMjdiZmUyYjg3ZDBiIn0.qBT2FZ2eXq2zQ9qDCxSKf-KJMkp_uBdYjPHWeNH9Z7o",
    domain: HOST, path: "/", secure: true, httpOnly: true, sameSite: "Lax",
  });
  await client.navigate("https://" + HOST + "/");
  await sleep(2500);
  console.log("title:", await client.eval("document.title"));
  console.log("ready:", await client.eval("!!(window.__SNIPER__ && window.__SNIPER__.ready)"));
  console.log("state:", JSON.stringify(await client.eval("window.__SNIPER__ ? __SNIPER__.state() : null")));
  await client.screenshot("artifacts/deploy-live.png");
} catch (e) { console.error(e.message); } finally { await cleanup(); }
