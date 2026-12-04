const url = "https://bucolic-smakager-dcaf94.netlify.app/";
for (const h of [{}, { Authorization: "Basic " + Buffer.from("x:My-Drop-Site").toString("base64") }, { Authorization: "Basic " + Buffer.from("user:My-Drop-Site").toString("base64") }]) {
  try {
    const r = await fetch(url, { headers: h });
    console.log(JSON.stringify(h) === "{}" ? "no-auth" : "with-auth", r.status, (await r.text()).slice(0, 80).replace(/\n/g, " "));
  } catch (e) { console.log("err", e.message); }
}
