export {};
// Test file for semgrep/pii.yml. Run: semgrep --test semgrep/
// This file is not part of the app. Do not import it.
declare const user: { phone: string; name: string };
declare const order: { code: string; address: { detail: string } };
declare function redirect(url: string): never;

// pii-log-object
// ruleid: pii-log-object
console.log("user", user);
// ruleid: pii-log-object
console.error(JSON.stringify(order));
// ok: pii-log-object
console.log("order", order.code);

// pii-in-url
// ruleid: pii-in-url
redirect(`/pesanan?phone=${user.phone}`);
// ruleid: pii-in-url
new URL(`https://example.com/?a=${order.address.detail}`);
// ok: pii-in-url
redirect(`/pesanan/${order.code}`);

// pii-in-error-message
// ruleid: pii-in-error-message
throw new Error(`bad number ${user.phone}`);
// ok: pii-in-error-message
throw new Error("bad number");
