// The booking page: bus, seats, details, payment and ticket, through the Fleet Manager booking API.
// The guide to the API is docs/booking-api.md in the fleetmanager repo.
(() => {
  // The ticket token and crypto.randomUUID both need HTTPS.
  if (!isSecureContext) { location.protocol = "https:"; return; }

  const HOST = "https://fleetmanager.pythonanywhere.com";
  const API = HOST + "/tickets/zain-ventures-india/api/v1/";
  const TICKET_KEY = "zvi-ticket";
  const DAY_MS = 86400000;
  const $ = (id) => document.getElementById(id);
  const TOWNS = JSON.parse($("towns").textContent);

  let stops = [];
  let trip = null;      // {bus, date, from, to}: what the API needs to book
  let chosen = null;    // the bus from buses/, for the words on the page
  let plan = null;      // the answer of seats/
  let map = null;
  let picked = { seats: [], total: "0.00" };
  let discount = null;
  let busy = false;

  // ---- The API ----------------------------------------------------------------

  async function call(path, { body, token, key, method } = {}) {
    const headers = {};
    if (body) headers["Content-Type"] = "application/json";
    if (token) headers["X-Ticket-Token"] = token;
    if (key) headers["Idempotency-Key"] = key;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
    let response, answer;
    try {
      response = await fetch(path.startsWith("http") ? path : API + path, {
        method: method || (body ? "POST" : "GET"), headers, body: body && JSON.stringify(body), signal: stop.signal,
      });
      answer = await response.json();
    } catch {
      throw { code: "no_network", message: "We could not connect. Check your internet and try again." };
    } finally {
      clearTimeout(timer);
    }
    if (response.ok) return answer;
    throw answer.error || { code: "server_error", message: "Something went wrong. Please try again." };
  }
  const query = (values) => "?" + new URLSearchParams(values);
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  // ---- Words and small helpers ------------------------------------------------

  const town = (name) => TOWNS[name.toUpperCase()] || name.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  const rupees = (amount) => "₹" + Number(amount).toLocaleString("en-IN");
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  // Always the time in India, also for a rider abroad.
  const format = (when, options) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options }).format(new Date(when));
  const clock = (iso) => format(iso, { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();
  const dayName = (when) => format(when, { weekday: "short", day: "numeric", month: "short" });
  const indiaDay = (when) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(when));
  const shiftDay = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * DAY_MS).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);

  // Names and messages go in as text, never as HTML.
  function add(parent, tag, text, attrs = {}) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    parent.append(el);
    return el;
  }
  function button(parent, text, look, click) {
    const el = add(parent, "button", text, { type: "button", class: look });
    el.addEventListener("click", async () => {
      el.disabled = true;
      try { await click(); } catch (error) { say(error); }
      el.disabled = false;
    });
    return el;
  }
  function say(error) {
    $("error").textContent = error ? error.message || "Something went wrong. Please try again." : "";
  }
  function fill(select, rows) {
    select.replaceChildren();
    for (const [value, text] of rows) add(select, "option", text, { value });
  }

  // ---- Steps: one on the screen at a time, and the Back button goes one step back ----

  let step = "seats";
  function go(next, { push = false, focus = true } = {}) {
    step = next;
    for (const name of ["seats", "details", "ticket", "closed"]) $("step-" + name).hidden = name !== next;
    $("find").hidden = next === "details";
    if (push) history.pushState({ step: next }, "");
    say();
    drawBar();
    if (!focus) return;
    scrollTo(0, 0);
    $("step-" + next).querySelector("h1, h2").focus({ preventScroll: true });
  }
  addEventListener("popstate", () => {
    if (step === "details") go("seats");
    else if (review && review.ticket.pnr !== payTried) leaveReview().catch(say);
    else if (step === "ticket") restart();
  });

  function drawBar() {
    const details = step === "details", paying = step === "ticket" && review;
    const seats = paying ? review.ticket.seats : picked.seats, total = paying ? review.ticket.total : details && discount ? discount.total : picked.total;
    $("action").hidden = !(paying || (seats.length && (step === "seats" || details)));
    document.body.classList.toggle("has-action", !$("action").hidden);
    $("sum").textContent = rupees(total);
    $("sum-note").textContent = plan && plan.open_seating ? plural(seats.length, "seat") : `${seats.length === 1 ? "Seat" : "Seats"} ${seats.join(", ")}`;
    $("next").textContent = busy ? "Please wait…" : paying ? `Pay ${rupees(total)}` : !details ? "Continue" : plan.pay_mode === "online" ? "Review booking" : "Book, pay on the bus";
    $("next").disabled = busy;
  }
  $("next").addEventListener("click", () => {
    if (step === "seats") go("details", { push: true });
    else if (step === "ticket") pay();
    else $("details-form").requestSubmit();
  });

  // ---- Step 1: the bus --------------------------------------------------------

  const from = $("from"), to = $("to");
  const shifts = {};    // how many days after the bus starts it reaches the boarding stop, for each pair of stops
  const stopNamed = (name) => stops.find((s) => s.name.toUpperCase() === (name || "").toUpperCase());

  function fillTo(want) {
    const here = stopNamed(from.value), names = here ? here.to : [];
    fill(to, names.map((name) => [name, town(name)]));
    const match = names.find((name) => name.toUpperCase() === (want || "").toUpperCase());
    to.value = match || names[names.length - 1] || "";
    const back = stopNamed(to.value);
    $("swap").disabled = !(back && back.to.includes(from.value));
  }

  function dropSeats() {
    if (map) map.stop();
    map = plan = trip = chosen = discount = null;
    picked = { seats: [], total: "0.00" };
    $("seat-box").hidden = true;
    $("seat-map").replaceChildren();
    drawBar();
  }

  // The day in the address and on the buttons is the day the rider boards. The API counts by the day the
  // bus starts, which is one day earlier for stops after midnight.
  const firstReads = {};   // the first read of a trip, with no date, starts together with stops/ to save a wait
  function firstBuses(pair) {
    const name = pair.from + ">" + pair.to, read = firstReads[name] || call("buses/" + query(pair));
    delete firstReads[name];
    return read;
  }

  let searches = 0;
  async function search(day) {
    const mine = ++searches, pair = { from: from.value, to: to.value }, name = pair.from + ">" + pair.to;
    dropSeats();
    say();
    history.replaceState(history.state, "", location.pathname + query({ ...pair, ...(day ? { date: day } : {}) }));
    writeWhatsApp(day);
    $("days").replaceChildren();
    $("buses").replaceChildren();
    add($("buses"), "p", "Looking for buses…", { class: "quiet" });
    try {
      if (!(name in shifts)) {
        const first = await firstBuses(pair);
        shifts[name] = first.buses.length ? daysBetween(first.date, indiaDay(first.buses[0].departure)) : 0;
        if (mine !== searches) return;
        if (!day || !first.date) return drawDay(first, shifts[name], day);
      }
      const shift = shifts[name];
      const answer = await call("buses/" + query({ ...pair, ...(day ? { date: shiftDay(day, -shift) } : {}), per_page: 50 }));
      if (mine === searches) drawDay(answer, shift, day);
    } catch (error) {
      if (mine !== searches) return;
      $("buses").replaceChildren();
      add($("buses"), "p", error.message, { class: "quiet" });
      button($("buses"), "Try again", "wa", () => search(day));
    }
  }

  function drawDay(answer, shift, asked) {
    const today = indiaDay(Date.now()), shown = answer.date ? shiftDay(answer.date, shift) : asked;
    const days = answer.days.map((day) => shiftDay(day, shift));
    for (const day of days) {
      const label = day === today ? "Today" : day === shiftDay(today, 1) ? "Tomorrow" : format(day + "T12:00:00+05:30", { weekday: "short" });
      const chip = button($("days"), "", "day-chip", () => search(day));
      add(chip, "small", label);
      add(chip, "b", format(day + "T12:00:00+05:30", { day: "numeric", month: "short" }));
      if (day === shown) chip.setAttribute("aria-current", "date");
    }
    const current = $("days").querySelector("[aria-current]");
    if (current) $("days").scrollLeft = current.offsetLeft - $("days").offsetLeft - 60;

    const box = $("buses");
    box.replaceChildren();
    if (!answer.buses.length) {
      add(box, "p", !days.length ? "No bus is on sale for this trip now. Ask us on WhatsApp, or call."
        : asked < today ? "This day has passed. Pick another day above." : `No bus on ${dayName(asked + "T12:00:00+05:30")}. Pick another day above.`, { class: "quiet" });
      const next = days.find((day) => day > asked);
      if (next) button(box, `See ${dayName(next + "T12:00:00+05:30")}`, "pill", () => search(next));
      return;
    }
    for (const bus of answer.buses) busCard(box, bus, answer.date, answer.buses.length === 1);
  }

  function clockRow(parent, item) {
    const row = add(parent, "div", "", { class: "clock" }), left = add(row, "div");
    add(left, "b", clock(item.departure));
    add(left, "span", `${town(item.from.name)}, ${dayName(item.departure)}`);
    const minutes = Math.round((new Date(item.arrival) - new Date(item.departure)) / 60000);
    add(add(row, "div", "", { class: "dur" }), "i", `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}`);
    const right = add(row, "div", "", { class: "end" });
    add(right, "b", clock(item.arrival));
    add(right, "span", `${town(item.to.name)}, ${dayName(item.arrival)}`);
  }

  function busCard(box, bus, date, only) {
    const card = add(box, "article", "", { class: "leg" });
    clockRow(card, bus);
    const line = add(card, "p", "", { class: "fare" });
    bus.prices.forEach((price, i) => {
      if (i) line.append(" · ");
      line.append(price.label + " ");
      add(line, "b", rupees(price.price));
    });
    add(card, "p", bus.seats_left ? `${plural(bus.seats_left, "place")} left` : "This bus is full.", { class: bus.seats_left > 8 ? "left" : "left few" });
    if (!bus.seats_left) return;
    const open = () => openSeats(bus, date);
    if (only) open();   // one bus that day: show its seats at once, with no extra tap
    else button(card, "Choose seats", "pill", () => { open(); $("seat-box").scrollIntoView({ behavior: "smooth" }); });
  }

  // ---- Step 2: the seats ------------------------------------------------------

  let seatScript = null;
  function loadScript(src) {
    return new Promise((done, fail) => {
      const script = add(document.head, "script", "", { src });
      script.onload = done;
      script.onerror = () => { script.remove(); fail({ message: "A part of the page did not load. Check your internet and try again." }); };
    });
  }

  async function openSeats(bus, date) {
    dropSeats();
    chosen = bus;
    const mine = trip = { bus: bus.bus, date, from: bus.from.id, to: bus.to.id };
    $("seat-box").hidden = false;
    add($("seat-map"), "p", "Loading the seats…", { class: "quiet" });
    try {
      seatScript = seatScript || loadScript(HOST + "/static/js/seat-map.js");
      await seatScript;
    } catch (error) {
      seatScript = null;
      if (mine === trip) seatsFailed(error, bus, date);
      return;
    }
    if (mine !== trip) return;
    map = BusSeatMap($("seat-map"), {
      url: API + "seats/" + query(mine),
      onLoad(answer) {
        const first = !plan;
        plan = answer;
        if (first) setUpDetails();
      },
      onChange(now) {
        picked = now;
        drawPassengers();
        drawBar();
        if (now.lost.length && step === "details") {
          if (!now.seats.length) go("seats");
          say({ message: `${now.lost.join(", ")} was just taken by someone else. Please check your seats.` });
        }
      },
      onError(error) { if (!plan) seatsFailed(error, bus, date); },   // a failed read later leaves the map as it is
    });
  }
  function seatsFailed(error, bus, date) {
    if (map) map.stop();
    $("seat-map").replaceChildren();
    add($("seat-map"), "p", error.message, { class: "quiet" });
    button($("seat-map"), "Try again", "wa", () => openSeats(bus, date));
  }

  // Two decks do not fit side by side on a phone, so it shows one at a time.
  function showDeck(n) {
    $("seat-map").dataset.deck = n;
    $("decks").querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
  }
  $("decks").querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => showDeck(i)));

  // ---- Step 3: the details ----------------------------------------------------

  const form = $("details-form"), phone = form.elements.phone, rider = form.elements.name, promo = form.elements.promo;
  const phoneDigits = () => phone.value.replace(/\D/g, "").replace(/^(0|91)(?=\d{10}$)/, "");

  function setUpDetails() {
    $("decks").hidden = plan.decks.length !== 2 || plan.open_seating;
    showDeck(0);
    $("trip-line").textContent = `${town(plan.from.name)} to ${town(plan.to.name)} · ${dayName(plan.departure)}, ${clock(plan.departure)}`;
    const points = plan.boarding_points;
    fill(form.elements.boarding, points.map((p) => [p.place, `${p.place}, ${clock(`2027-01-01T${p.time}:00+05:30`)}`]));
    if (points.length > 1) form.elements.boarding.prepend(new Option("Choose where you board", "", true, true));
    form.elements.boarding.required = points.length > 1;
    $("boarding-row").hidden = points.length < 2;
    $("policy").hidden = !plan.cancellation_policy;
    $("policy-text").textContent = plan.cancellation_policy;
    $("offers").replaceChildren();
    for (const offer of plan.offers) {
      button($("offers"), `${offer.code}: ${offer.type === "percent" ? Number(offer.value) + "%" : rupees(offer.value)} off`, "offer", () => {
        promo.value = offer.code;
        return checkPromo();
      });
    }
  }

  function drawPassengers() {
    const box = $("passengers"), had = {};
    box.querySelectorAll("input:checked").forEach((input) => { had[input.name] = input.value; });
    box.replaceChildren();
    picked.seats.forEach((seat, i) => {
      const name = "gender-" + seat, row = add(box, "fieldset", "", { class: "who" });
      add(row, "legend", plan && plan.open_seating ? `Passenger ${i + 1}` : `Seat ${seat}`);
      const group = add(row, "div", "", { class: "segments" });
      for (const [value, text] of [["M", "Male"], ["F", "Female"], ["O", "Other"]]) {
        const label = add(group, "label"), input = add(label, "input", "", { type: "radio", name, value, required: "" });
        input.checked = had[name] === value;
        add(label, "span", text);
      }
    });
    checkPromo();
  }

  let asked = 0, promoCheck = Promise.resolve();
  function checkPromo() { return promoCheck = askPromo(); }
  async function askPromo() {
    const code = promo.value.trim(), mine = ++asked;
    discount = null;
    $("promo-note").textContent = "";
    drawBar();
    if (!code || !picked.seats.length) return;
    try {
      const answer = await call("promo/", { body: { code, amount: picked.total, seats: picked.seats.length, phone: phoneDigits() } });
      if (mine !== asked) return;
      discount = answer;
      $("promo-note").textContent = `${answer.code} takes off ${rupees(answer.discount)}.`;
      drawBar();
    } catch (error) {
      if (mine === asked) $("promo-note").textContent = error.message;
    }
  }
  promo.addEventListener("change", checkPromo);
  phone.addEventListener("input", () => phone.setCustomValidity(""));
  phone.addEventListener("change", () => { if (promo.value.trim()) checkPromo(); });   // some codes are only for chosen numbers

  // ---- Step 4: book and pay ---------------------------------------------------

  // The same booking sent again (a double tap, a slow line) has the same key, so it makes one ticket.
  let key = { of: "", value: "" };
  function keyFor(body) {
    const seats = plan.open_seating ? body.seats.length : body.seats.map((s) => s.label).sort();
    const of = JSON.stringify([body.bus, body.date, body.from, body.to, body.phone, seats]);
    if (key.of !== of) key = { of, value: crypto.randomUUID() };
    return key.value;
  }
  async function send(body) {
    for (let tries = 0; ; tries++) {
      try {
        return await call("bookings/", { body, key: keyFor(body) });
      } catch (error) {
        if (tries === 2 || !["no_network", "busy", "server_error"].includes(error.code)) throw error;
        await wait(2000);
      }
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    phone.setCustomValidity(/^[6-9]\d{9}$/.test(phoneDigits()) ? "" : "Enter a 10-digit mobile number.");
    if (!form.reportValidity()) return;
    busy = true;
    say();
    drawBar();
    try {
      await promoCheck;
      const ticket = await send({
        ...trip,
        seats: picked.seats.map((label) => ({ label, name: "", gender: form.elements["gender-" + label].value })),
        name: rider.value.trim(), phone: phoneDigits(), boarding: form.elements.boarding.value,
        promo_code: promo.value.trim(),
        shown_total: discount ? discount.total : picked.total,
      });
      key = { of: "", value: "" };
      keep(ticket);   // before the payment, which leaves this page
      map.stop();
      showTicket(ticket, { justBooked: true });   // when it waits for the payment, this is the review
    } catch (error) {
      if (error.code === "key_used") key = { of: "", value: "" };
      if (error.code === "seats_taken") go("seats");
      if (error.code === "seats_taken" || error.code === "price_changed") await map.reload();
      if (error.code === "price_changed") checkPromo();
      say(error);
    }
    busy = false;
    drawBar();
  });

  // The seats are held, and the rider checks the booking. Razorpay opens only when they tap Pay.
  let payTried = "";    // the PNR that Pay was tapped for: a payment for it may be on its way
  let review = null;    // {ticket, token, path, open}
  // Razorpay cannot call a page inside these apps, so there it sends the browser to Fleet Manager and back.
  const IN_APP = /FBA[NV]|Instagram|; wv\)/.test(navigator.userAgent);
  async function pay() {
    const now = review;
    payTried = now.ticket.pnr;
    busy = true;
    say();
    drawBar();
    try {
      const { payment } = await call(now.path + "pay/", { method: "POST", token: now.token });
      if (!window.Razorpay) await loadScript(payment.script);
      const { callback_url: proofUrl, redirect, ...options } = payment.options;
      const checkout = new window.Razorpay(IN_APP ? payment.options : {
        ...options,
        handler: (proof) => { now.open = false; paid(now, proofUrl, proof); },
        modal: { ondismiss: () => { if (now.open) { now.open = false; reread(now).catch(say); } } },
      });
      checkout.open();
      now.open = !IN_APP;
      // The browser asks before it closes the page. A property, not a listener: Razorpay switches it off to open a UPI app.
      window.onbeforeunload = (event) => { if (now.open) event.preventDefault(); };
      watch(now);
    } catch (error) {
      if (error.code === "nothing_to_pay") await reread(now).catch(() => { /* the message below is enough */ });
      say(error);
    }
    busy = false;
    drawBar();
  }
  // Fleet Manager checks Razorpay's signature and books the seat. The answer cannot be read from here: the ticket tells.
  async function paid({ ticket, token }, proofUrl, proof) {
    const { pnr } = ticket;
    keep({ pnr, token, paid: true });
    showTicket({ ...ticket, token }, { checking: true });
    const sent = fetch(proofUrl, { method: "POST", mode: "no-cors", keepalive: true, body: new URLSearchParams(proof) }).catch(() => { /* Fleet Manager asks Razorpay itself */ });
    await Promise.race([sent, wait(8000)]);
    showPaid(pnr, token);
  }
  // Razorpay's window can stay open after the payment, and it can ignore close(). Only a new page surely removes it.
  function showPaid(pnr, token) {
    if (!keep({ pnr, token, paid: true })) return follow(pnr, token, { paid: true }).catch(say);   // a new page would not know the ticket
    window.onbeforeunload = null;
    document.querySelectorAll(".razorpay-container").forEach((box) => box.remove());   // or it may ask "Leave this page?"
    history.replaceState(null, "", "#" + query({ pnr, status: "checking" }).slice(1));   // location.hash would count as Back
    location.reload();
  }
  // Each read makes Fleet Manager ask Razorpay, so the ticket is found also when the window tells us nothing,
  // or when the rider closed it. It goes on for 10 minutes: a payment can come after the time to pay.
  let watched = "";
  async function watch({ ticket: { pnr }, token, path }) {
    if (watched === pnr) return;
    watched = pnr;
    for (let reads = 0; reads < 120; reads++) {
      await wait(5000);
      if (watched !== pnr || (kept() || {}).paid) return;
      const ticket = await call(path, { token }).catch(() => null);
      if (watched !== pnr || (kept() || {}).paid) return;
      if (ticket && (ticket.status === "confirmed" || ticket.refund_waiting)) return showPaid(pnr, token);
    }
    watched = "";
  }
  async function reread({ path, token }) { showTicket({ ...await call(path, { token }), token }); }
  // Gives the seats back first, or the rider would see their own seats as taken.
  async function leaveReview() {
    await call(review.path + "cancel/", { method: "POST", token: review.token });
    restart();
  }

  // ---- Step 5: the ticket -----------------------------------------------------

  // This phone keeps the last ticket. Its token opens the ticket, so it never goes into a link.
  let last = null;      // for a browser that lets no page store anything
  function keep({ pnr, token, paid = false }) {
    last = { pnr, token, paid: paid === true };   // a ticket from Fleet Manager has its own `paid`, a list
    try { localStorage.setItem(TICKET_KEY, JSON.stringify(last)); return true; } catch { return false; /* private mode */ }
  }
  function kept() {
    try { return JSON.parse(localStorage.getItem(TICKET_KEY)) || last; } catch { return last; }
  }

  const CHECKING = "We are checking your payment";
  const WORDS = { held: "Review and pay", confirmed: "You are booked", expired: "The time to pay ran out", cancelled: "This ticket is cancelled" };

  let following = 0;
  function showTicket(ticket, { justBooked = false, checking = false } = {}) {
    const mine = ++following;
    if (step !== "ticket") go("ticket", { push: step === "seats" });
    const token = ticket.token || kept().token, path = `bookings/${ticket.pnr}/`, box = $("ticket");
    $("ticket-title").textContent = checking ? CHECKING : WORDS[ticket.status] || ticket.status;
    box.replaceChildren();
    review = ticket.can_pay && !checking ? { ticket, token, path } : null;   // no second payment while we check the first
    drawBar();
    // Above the ticket, so it is read before Pay: Razorpay's window covers this page.
    if (review) add(box, "p", "Do not close this page while you pay. If you pay in another app, come back here and wait for “You are booked”.", { class: "warn" });
    if (checking) add(box, "p", "Do not close this page. This can take up to 2 minutes.", { class: "warn" });
    const card = add(box, "div", "", { class: "leg" });
    if (ticket.status === "confirmed") {
      card.append($("drive").content.cloneNode(true));
      if (justBooked) card.firstElementChild.classList.add("play");
    }
    const top = add(card, "div", "", { class: "pnr" });
    add(top, "span", "PNR");
    add(top, "b", ticket.pnr);
    clockRow(card, ticket);
    const facts = add(card, "dl", "", { class: "slip" });
    const fact = (name, value) => { const row = add(facts, "div"); add(row, "dt", name); add(row, "dd", value); };
    fact(ticket.seats.length === 1 ? "Seat" : "Seats", ticket.seat_text);
    fact("Board at", `${ticket.boarding.place === ticket.from.name ? town(ticket.from.name) : ticket.boarding.place}, ${clock(`2027-01-01T${ticket.boarding.time}:00+05:30`)}`);
    fact("Name", ticket.name);
    if (ticket.status === "held" && phoneDigits()) fact("Mobile number", phoneDigits());
    fact("Total", rupees(ticket.total));
    if (ticket.status === "confirmed" && Number(ticket.amount_due)) fact("Still to pay", rupees(ticket.amount_due));
    if (review && ticket.hold_expires_at) add(box, "p", `You are not booked until you pay. We keep your ${ticket.seats.length === 1 ? "seat" : "seats"} until ${clock(ticket.hold_expires_at)}.`, { class: "quiet" });
    if (review && ticket.hold_expires_at) {
      const now = review;
      setTimeout(() => { if (mine === following && !now.open) reread(now).catch(() => { /* Pay says what is wrong */ }); }, new Date(ticket.hold_expires_at) - Date.now() + 2000);
    }
    if (ticket.refund_waiting) add(box, "p", "Your payment came, but we could not use it. We will give this money back to you. Call us if you need help.", { class: "warn" });

    if (ticket.status === "cancelled" && ticket.paid && ticket.paid.length) add(box, "p", "Call us if you have a question about your refund.", { class: "quiet" });

    const row = add(box, "div", "", { class: "cta" });
    if (ticket.status === "confirmed") add(row, "a", "Download the ticket", { class: "pill", href: ticket.pdf_url });
    if (review) {
      button(row, "Change booking", "wa", leaveReview);
    } else if (!checking) {
      button(row, "Book another ticket", "wa", restart);
    }
    if (ticket.can_cancel && ticket.status === "confirmed") {
      button(row, "Cancel this ticket", "text-button", () => {
        $("cancel-text").textContent = ticket.cancellation_policy || "Your seats go back on sale at once. Call us about the refund.";
        $("cancel-yes").onclick = async () => {
          $("cancel").close();
          try { showTicket(await call(path + "cancel/", { method: "POST", token })); } catch (error) { say(error); }
        };
        $("cancel").showModal();
      });
    }
  }
  $("cancel-no").addEventListener("click", () => $("cancel").close());

  function restart() {
    following++;
    review = null;
    watched = "";
    go("seats");
    if (from.value) search(new URLSearchParams(location.search).get("date") || "");
    else start();
  }

  // After a payment: read the ticket every 3 seconds, for 2 minutes, until it is booked. A rider who paid
  // never sees Pay again, also when the time to pay ran out while the bank was slow.
  async function follow(pnr, token, { paid = false, justBooked = true } = {}) {
    for (let reads = 0; ; reads++) {
      const ticket = await call(`bookings/${pnr}/`, { token }).catch((error) => {
        if (!paid || reads === 40) throw error;
      });
      if (!ticket) { await wait(3000); continue; }
      const checking = paid && ["held", "expired"].includes(ticket.status) && !ticket.refund_waiting;
      showTicket({ ...ticket, token }, { justBooked, checking });
      const mine = following;
      if (!checking) return;
      if (reads === 40) {
        $("ticket").querySelector(".warn").remove();
        add($("ticket"), "p", `Do not pay again. We will confirm your ticket or give your money back. To ask about it, call us with your PNR, ${pnr}.`, { class: "warn" });
        button($("ticket"), "Check again", "wa", () => follow(pnr, token, { paid }));
        return;
      }
      await wait(3000);
      if (mine !== following) return;   // the rider did something else since
    }
  }

  $("find-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const { pnr, phone: number } = event.target.elements;
    say();
    try {
      const ticket = await call("bookings/find/", { body: { pnr: pnr.value.trim(), phone: number.value.replace(/\D/g, "").slice(-10) } });
      keep(ticket);
      showTicket(ticket);
    } catch (error) { say(error); }
  });

  // A ticket from before stays one tap away, and does not stand in the way of a new booking.
  async function offerKeptTicket() {
    const saved = kept();
    if (!saved) return;
    const ticket = await call(`bookings/${saved.pnr}/`, { token: saved.token });
    const checking = saved.paid && ["held", "expired"].includes(ticket.status);
    if (!(checking || ["held", "confirmed"].includes(ticket.status)) || new Date(ticket.arrival) < Date.now()) return;
    $("kept-text").textContent = `${checking ? CHECKING : ticket.status === "held" ? "Not paid yet" : "Your ticket"}: ${town(ticket.from.name)} to ${town(ticket.to.name)}, ${dayName(ticket.departure)}`;
    $("kept").hidden = false;
    $("kept").onclick = () => follow(saved.pnr, saved.token, { paid: saved.paid, justBooked: checking }).catch(say);
  }

  // ---- Start ------------------------------------------------------------------

  // WhatsApp carries the trip, so the first message already says what the rider wants.
  function writeWhatsApp(day) {
    const text = `Hi, I want to book a ticket from ${town(from.value)} to ${town(to.value)}${day ? ` on ${dayName(day + "T12:00:00+05:30")}` : ""}.`;
    document.querySelectorAll('a[href*="wa.me/16812393370"]').forEach((a) => { a.href = "https://wa.me/16812393370?text=" + encodeURIComponent(text); });
  }

  from.addEventListener("change", () => { fillTo(to.value); search(currentDay()); });
  to.addEventListener("change", () => { fillTo(to.value); search(currentDay()); });
  $("swap").addEventListener("click", () => {
    const start = from.value;
    from.value = to.value;
    fillTo(start);
    search(currentDay());
  });
  function currentDay() { return new URLSearchParams(location.search).get("date") || ""; }

  async function start() {
    const ask = new URLSearchParams(location.search), pair = { from: ask.get("from"), to: ask.get("to") };
    if (pair.from && pair.to) {
      const read = firstReads[pair.from + ">" + pair.to] = call("buses/" + query(pair));
      read.catch(() => { /* search() shows the error */ });
    }
    try {
      ({ stops } = await call("stops/"));
    } catch {
      $("closed-title").textContent = "Online booking did not load";
      $("closed-text").textContent = "Try again in a minute, or book another way.";
      return go("closed", { focus: false });
    }
    stops = stops.filter((s) => s.to.length);
    if (!stops.length) return go("closed", { focus: false });
    fill(from, stops.map((s) => [s.name, town(s.name)]));
    from.value = (stopNamed(ask.get("from")) || stopNamed("ROURKELA") || stops[0]).name;
    fillTo(ask.get("to") || (from.value.toUpperCase() === "PATNA" ? "ROURKELA" : "PATNA"));
    const day = ask.get("date");
    search(/^\d{4}-\d\d-\d\d$/.test(day || "") ? day : "");
  }
  $("closed-again").addEventListener("click", () => location.reload());

  // Back from the payment: #pnr=…&status=…&token=…
  const back = new URLSearchParams(location.hash.slice(1)), backPnr = back.get("pnr");
  if (backPnr) {
    history.replaceState(null, "", location.pathname + location.search);   // the token leaves the address bar at once
    const saved = kept();
    // Only the ticket this phone booked. A link from someone else could open their unpaid ticket for this rider to pay.
    if (saved && saved.pnr === backPnr) {
      const { token } = saved, paid = back.get("status") !== "failed";
      keep({ pnr: backPnr, token, paid });
      $("ticket-title").textContent = "Loading your ticket…";
      go("ticket", { focus: false });
      follow(backPnr, token, { paid }).then(() => {
        if (back.get("status") === "failed") say({ message: "The payment did not go through. No seat is lost yet: tap Pay to try again." });
      }).catch((error) => {
        $("ticket-title").textContent = "We could not load your ticket";
        button($("ticket"), "Try again", "pill", () => follow(backPnr, token, { paid }));
        say(error);
      });
    } else {
      $("find").open = true;
      $("find-form").elements.pnr.value = backPnr;
      start().then(() => say({ message: `Enter your mobile number below to open ticket ${backPnr}.` }));
    }
  } else {
    start();
    offerKeptTicket().catch(() => { /* an old ticket: nothing to show */ });
  }
})();
