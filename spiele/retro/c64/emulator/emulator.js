/*! C64-Emulator für Trashy Gecko – Grundlage: mohrt/c64 (MIT-Lizenz, https://github.com/mohrt/c64), eigene Anpassungen (Schnittstelle, Ladeautomat, Joystick-Ports, Tastatur, Ton, Schnappschüsse). Keine ROMs und keine Spieleabbilder in dieser Datei. Siehe LIZENZ.txt. */
//#region src/audio/sid-worklet.ts?worker&url
var e = new URL("assets/sid-worklet-DSskbfX5.js", import.meta.url).href, t = class t {
	context;
	node;
	enabled = !0;
	gain;
	constructor(e, t) {
		this.context = e, this.node = t, this.gain = e.createGain(), t.connect(this.gain).connect(e.destination);
	}
	static async create() {
		let n = new AudioContext({ latencyHint: "interactive" });
		await n.audioWorklet.addModule(e);
		let r = new AudioWorkletNode(n, "sid-player", { outputChannelCount: [2] });
		return new t(n, r);
	}
	get sampleRate() {
		return this.context.sampleRate;
	}
	get running() {
		return this.context.state === "running";
	}
	resumeOnGesture(e, t) {
		let n = () => {
			this.context.resume().then(() => {
				this.running && (e.removeEventListener("pointerdown", n), e.removeEventListener("keydown", n), t());
			}).catch(() => {});
		};
		e.addEventListener("pointerdown", n), e.addEventListener("keydown", n);
	}
	setEnabled(e) {
		this.enabled = e, e || this.flush();
	}
	setVolume(e) {
		this.gain.gain.value = e;
	}
	play(e) {
		this.enabled && this.running && e.length !== 0 && this.node.port.postMessage(e, [e.buffer]);
	}
	flush() {
		this.node.port.postMessage("flush");
	}
	close() {
		this.enabled = !1;
		try {
			this.flush();
		} catch {}
		this.context.close().catch(() => {});
	}
}, n = 198, r = 157, i = 1024, a = 40, o = 25, s = c("READY.");
function c(e) {
	return [...e].map((e) => {
		let t = e.charCodeAt(0);
		return t >= 64 && t < 96 ? t - 64 : t;
	});
}
function l(e, t, n) {
	let r = i + t * a;
	return n.every((t, n) => (e.bus.ram[r + n] & 127) === t);
}
function u(e) {
	if (!e.bus.kernalVisible || !e.bus.basicVisible || !(e.bus.ram[r] & 128) || e.bus.ram[n] !== 0) return !1;
	for (let t = 0; t < o; t++) if (l(e, t, s)) return !0;
	return !1;
}
//#endregion
//#region src/cia/cia.ts
var d = 0, f = 1, p = 2, m = 3, h = 4, g = 5, _ = 6, v = 7, y = 13, ee = 14, te = 15, ne = 1, re = 2, ie = 128, ae = 1, oe = 8, se = 16, ce = 32, le = 96, ue = 0, de = 64, fe = class {
	counter = 65535;
	latch = 65535;
	control = 0;
	get running() {
		return (this.control & ae) !== 0;
	}
	setLatchLow(e) {
		this.latch = this.latch & 65280 | e;
	}
	setLatchHigh(e) {
		this.latch = this.latch & 255 | e << 8, this.running || (this.counter = this.latch);
	}
	writeControl(e) {
		e & se && (this.counter = this.latch), this.control = e & -17;
	}
	countDown(e) {
		if (this.counter -= e, this.counter >= 0) return 0;
		let t = -this.counter - 1;
		if (this.control & oe) return this.control &= -2, this.counter = this.latch, 1;
		let n = this.latch + 1;
		return this.counter = this.latch - t % n, 1 + Math.floor(t / n);
	}
}, pe = class {
	ports;
	interrupt = !1;
	pra = 0;
	prb = 0;
	ddra = 0;
	ddrb = 0;
	timerA = new fe();
	timerB = new fe();
	icrFlags = 0;
	icrMask = 0;
	otherRegisters = /* @__PURE__ */ new Uint8Array(16);
	constructor(e = {}) {
		this.ports = e;
	}
	reset() {
		this.pra = this.prb = this.ddra = this.ddrb = 0, this.timerA.counter = this.timerA.latch = 65535, this.timerB.counter = this.timerB.latch = 65535, this.timerA.control = this.timerB.control = 0, this.icrFlags = this.icrMask = 0, this.interrupt = !1, this.otherRegisters.fill(0), this.ports.onOutputChange?.();
	}
	get portAOutput() {
		return (this.pra | ~this.ddra) & 255;
	}
	get portBOutput() {
		return (this.prb | ~this.ddrb) & 255;
	}
	tick(e) {
		let t = 0;
		if (this.timerA.running && !(this.timerA.control & ce) && (t = this.timerA.countDown(e), t && this.raise(ne)), this.timerB.running) {
			let n = this.timerB.control & le, r = 0;
			n === ue ? r = e : n & de && (r = t), r && this.timerB.countDown(r) && this.raise(re);
		}
	}
	read(e) {
		switch (e) {
			case d: return this.portAOutput & (this.ports.readPortA?.() ?? 255);
			case f: return this.portBOutput & (this.ports.readPortB?.() ?? 255);
			case p: return this.ddra;
			case m: return this.ddrb;
			case h: return this.timerA.counter & 255;
			case g: return this.timerA.counter >> 8;
			case _: return this.timerB.counter & 255;
			case v: return this.timerB.counter >> 8;
			case y: {
				let e = this.icrFlags | (this.interrupt ? ie : 0);
				return this.icrFlags = 0, this.interrupt = !1, e;
			}
			case ee: return this.timerA.control;
			case te: return this.timerB.control;
			default: return this.otherRegisters[e];
		}
	}
	write(e, t) {
		switch (e) {
			case d:
				this.pra = t, this.ports.onOutputChange?.();
				break;
			case f:
				this.prb = t, this.ports.onOutputChange?.();
				break;
			case p:
				this.ddra = t, this.ports.onOutputChange?.();
				break;
			case m:
				this.ddrb = t, this.ports.onOutputChange?.();
				break;
			case h:
				this.timerA.setLatchLow(t);
				break;
			case g:
				this.timerA.setLatchHigh(t);
				break;
			case _:
				this.timerB.setLatchLow(t);
				break;
			case v:
				this.timerB.setLatchHigh(t);
				break;
			case y:
				t & ie ? this.icrMask |= t & 31 : this.icrMask &= ~t & 31, this.updateInterrupt();
				break;
			case ee:
				this.timerA.writeControl(t);
				break;
			case te:
				this.timerB.writeControl(t);
				break;
			default: this.otherRegisters[e] = t;
		}
	}
	raise(e) {
		this.icrFlags |= e, this.updateInterrupt();
	}
	updateInterrupt() {
		this.icrFlags & this.icrMask && (this.interrupt = !0);
	}
}, me = 1, he = 2, ge = 4, _e = 8, ve = 16, ye = 32, be = 64, xe = 128, Se = 65530, Ce = 65532, we = 65534, Te = 7, Ee = 2, De = 238, b = new Uint8Array([
	7,
	6,
	2,
	8,
	3,
	3,
	5,
	5,
	3,
	2,
	2,
	2,
	4,
	4,
	6,
	6,
	2,
	5,
	2,
	8,
	4,
	4,
	6,
	6,
	2,
	4,
	2,
	7,
	4,
	4,
	7,
	7,
	6,
	6,
	2,
	8,
	3,
	3,
	5,
	5,
	4,
	2,
	2,
	2,
	4,
	4,
	6,
	6,
	2,
	5,
	2,
	8,
	4,
	4,
	6,
	6,
	2,
	4,
	2,
	7,
	4,
	4,
	7,
	7,
	6,
	6,
	2,
	8,
	3,
	3,
	5,
	5,
	3,
	2,
	2,
	2,
	3,
	4,
	6,
	6,
	2,
	5,
	2,
	8,
	4,
	4,
	6,
	6,
	2,
	4,
	2,
	7,
	4,
	4,
	7,
	7,
	6,
	6,
	2,
	8,
	3,
	3,
	5,
	5,
	4,
	2,
	2,
	2,
	5,
	4,
	6,
	6,
	2,
	5,
	2,
	8,
	4,
	4,
	6,
	6,
	2,
	4,
	2,
	7,
	4,
	4,
	7,
	7,
	2,
	6,
	2,
	6,
	3,
	3,
	3,
	3,
	2,
	2,
	2,
	2,
	4,
	4,
	4,
	4,
	2,
	6,
	2,
	6,
	4,
	4,
	4,
	4,
	2,
	5,
	2,
	5,
	5,
	5,
	5,
	5,
	2,
	6,
	2,
	6,
	3,
	3,
	3,
	3,
	2,
	2,
	2,
	2,
	4,
	4,
	4,
	4,
	2,
	5,
	2,
	5,
	4,
	4,
	4,
	4,
	2,
	4,
	2,
	4,
	4,
	4,
	4,
	4,
	2,
	6,
	2,
	8,
	3,
	3,
	5,
	5,
	2,
	2,
	2,
	2,
	4,
	4,
	6,
	6,
	2,
	5,
	2,
	8,
	4,
	4,
	6,
	6,
	2,
	4,
	2,
	7,
	4,
	4,
	7,
	7,
	2,
	6,
	2,
	8,
	3,
	3,
	5,
	5,
	2,
	2,
	2,
	2,
	4,
	4,
	6,
	6,
	2,
	5,
	2,
	8,
	4,
	4,
	6,
	6,
	2,
	4,
	2,
	7,
	4,
	4,
	7,
	7
]), Oe = class {
	bus;
	a = 0;
	x = 0;
	y = 0;
	sp = 253;
	pc = 0;
	flagC = !1;
	flagZ = !1;
	flagI = !0;
	flagD = !1;
	flagV = !1;
	flagN = !1;
	irqLine = !1;
	totalCycles = 0;
	jammedAt = -1;
	nmiPending = !1;
	extraCycles = 0;
	opcode = 234;
	constructor(e) {
		this.bus = e;
	}
	reset() {
		this.a = 0, this.x = 0, this.y = 0, this.sp = 253, this.flagI = !0, this.flagD = !1, this.nmiPending = !1, this.jammedAt = -1, this.pc = this.read16(Ce);
	}
	triggerNmi() {
		this.nmiPending = !0;
	}
	setOverflow() {
		this.flagV = !0;
	}
	get nextStepCycles() {
		return this.jammedAt >= 0 ? Ee : this.nmiPending || this.irqLine && !this.flagI ? Te : b[this.bus.read(this.pc)];
	}
	get accessCycle() {
		return b[this.opcode] + this.extraCycles - 1;
	}
	returnFromSubroutine() {
		let e = this.pull();
		this.pc = (e | this.pull() << 8) + 1 & 65535;
	}
	get status() {
		return (this.flagC ? me : 0) | (this.flagZ ? he : 0) | (this.flagI ? ge : 0) | (this.flagD ? _e : 0) | ye | (this.flagV ? be : 0) | (this.flagN ? xe : 0);
	}
	set status(e) {
		this.flagC = (e & me) !== 0, this.flagZ = (e & he) !== 0, this.flagI = (e & ge) !== 0, this.flagD = (e & _e) !== 0, this.flagV = (e & be) !== 0, this.flagN = (e & xe) !== 0;
	}
	step() {
		let e;
		if (this.jammedAt >= 0) e = Ee;
		else if (this.nmiPending) this.nmiPending = !1, this.interrupt(Se, !1), e = Te;
		else if (this.irqLine && !this.flagI) this.interrupt(we, !1), e = Te;
		else {
			this.extraCycles = 0;
			let t = this.fetch();
			this.opcode = t, this.execute(t) ? e = b[t] + this.extraCycles : (this.pc = this.pc - 1 & 65535, this.jammedAt = this.pc, e = Ee);
		}
		return this.totalCycles += e, e;
	}
	read16(e) {
		return this.bus.read(e) | this.bus.read(e + 1 & 65535) << 8;
	}
	fetch() {
		let e = this.bus.read(this.pc);
		return this.pc = this.pc + 1 & 65535, e;
	}
	fetch16() {
		return this.fetch() | this.fetch() << 8;
	}
	push(e) {
		this.bus.write(256 | this.sp, e), this.sp = this.sp - 1 & 255;
	}
	pull() {
		return this.sp = this.sp + 1 & 255, this.bus.read(256 | this.sp);
	}
	interrupt(e, t) {
		this.push(this.pc >> 8), this.push(this.pc & 255), this.push(this.status | (t ? ve : 0)), this.flagI = !0, this.pc = this.read16(e);
	}
	zp() {
		return this.fetch();
	}
	zpX() {
		return this.fetch() + this.x & 255;
	}
	zpY() {
		return this.fetch() + this.y & 255;
	}
	abs() {
		return this.fetch16();
	}
	indexed(e, t, n) {
		let r = e + t & 65535;
		return n && (r & 65280) != (e & 65280) && this.extraCycles++, r;
	}
	absX(e) {
		return this.indexed(this.fetch16(), this.x, e);
	}
	absY(e) {
		return this.indexed(this.fetch16(), this.y, e);
	}
	indX() {
		let e = this.fetch() + this.x & 255;
		return this.bus.read(e) | this.bus.read(e + 1 & 255) << 8;
	}
	indY(e) {
		let t = this.fetch(), n = this.bus.read(t) | this.bus.read(t + 1 & 255) << 8;
		return this.indexed(n, this.y, e);
	}
	setNZ(e) {
		return this.flagZ = e === 0, this.flagN = !!(e & 128), e;
	}
	adc(e) {
		let t = +!!this.flagC;
		if (this.flagD) {
			let n = (this.a & 15) + (e & 15) + t;
			n > 9 && (n += 6);
			let r = n <= 15 ? (n & 15) + (this.a & 240) + (e & 240) : (n & 15) + (this.a & 240) + (e & 240) + 16;
			this.flagZ = !(this.a + e + t & 255), this.flagN = !!(r & 128), this.flagV = !!((this.a ^ r) & 128) && !((this.a ^ e) & 128), (r & 496) > 144 && (r += 96), this.flagC = (r & 4080) > 240, this.a = r & 255;
		} else {
			let n = this.a + e + t;
			this.flagV = !!(~(this.a ^ e) & (this.a ^ n) & 128), this.flagC = n > 255, this.a = this.setNZ(n & 255);
		}
	}
	sbc(e) {
		let t = +!this.flagC, n = this.a - e - t;
		if (this.flagV = !!((this.a ^ e) & (this.a ^ n) & 128), this.flagC = n >= 0, this.setNZ(n & 255), this.flagD) {
			let n = (this.a & 15) - (e & 15) - t, r = n & 16 ? n - 6 & 15 | (this.a & 240) - (e & 240) - 16 : n & 15 | (this.a & 240) - (e & 240);
			r & 256 && (r -= 96), this.a = r & 255;
		} else this.a = n & 255;
	}
	compare(e, t) {
		let n = e - t;
		this.flagC = n >= 0, this.setNZ(n & 255);
	}
	bit(e) {
		this.flagZ = (this.a & e) === 0, this.flagN = !!(e & 128), this.flagV = !!(e & 64);
	}
	asl(e) {
		return this.flagC = !!(e & 128), this.setNZ(e << 1 & 255);
	}
	lsr(e) {
		return this.flagC = !!(e & 1), this.setNZ(e >> 1);
	}
	rol(e) {
		let t = (e << 1 | !!this.flagC) & 255;
		return this.flagC = !!(e & 128), this.setNZ(t);
	}
	ror(e) {
		let t = e >> 1 | (this.flagC ? 128 : 0);
		return this.flagC = !!(e & 1), this.setNZ(t);
	}
	rmw(e, t) {
		let n = this.bus.read(e);
		this.bus.write(e, n), this.bus.write(e, t(n));
	}
	branch(e) {
		let t = this.fetch();
		if (!e) return;
		let n = this.pc + (t < 128 ? t : t - 256) & 65535;
		this.extraCycles += (n & 65280) == (this.pc & 65280) ? 1 : 2, this.pc = n;
	}
	aslOp = (e) => this.asl(e);
	lsrOp = (e) => this.lsr(e);
	rolOp = (e) => this.rol(e);
	rorOp = (e) => this.ror(e);
	incOp = (e) => this.setNZ(e + 1 & 255);
	decOp = (e) => this.setNZ(e - 1 & 255);
	sloOp = (e) => {
		let t = this.asl(e);
		return this.a = this.setNZ(this.a | t), t;
	};
	rlaOp = (e) => {
		let t = this.rol(e);
		return this.a = this.setNZ(this.a & t), t;
	};
	sreOp = (e) => {
		let t = this.lsr(e);
		return this.a = this.setNZ(this.a ^ t), t;
	};
	rraOp = (e) => {
		let t = this.ror(e);
		return this.adc(t), t;
	};
	dcpOp = (e) => {
		let t = e - 1 & 255;
		return this.compare(this.a, t), t;
	};
	iscOp = (e) => {
		let t = e + 1 & 255;
		return this.sbc(t), t;
	};
	lax(e) {
		this.a = this.x = this.setNZ(e);
	}
	arr(e) {
		let t = this.a & e, n = this.flagC ? 128 : 0, r = t >> 1 | n;
		this.flagD ? (this.flagN = n !== 0, this.flagZ = r === 0, this.flagV = !!((t ^ r) & 64), (t & 15) + (t & 1) > 5 && (r = r & 240 | r + 6 & 15), this.flagC = (t + (t & 16) & 496) > 80, this.flagC && (r += 96)) : (this.setNZ(r), this.flagC = !!(r & 64), this.flagV = !!((r >> 6 ^ r >> 5) & 1)), this.a = r & 255;
	}
	storeAndHigh(e, t, n) {
		let r = n & (e >> 8) + 1 & 255, i = e + t & 65535;
		(e & 255) + t > 255 && (i = i & 255 | r << 8), this.bus.write(i, r);
	}
	indirectBaseY() {
		let e = this.fetch();
		return this.bus.read(e) | this.bus.read(e + 1 & 255) << 8;
	}
	execute(e) {
		let t = this.bus;
		switch (e) {
			case 9:
				this.a = this.setNZ(this.a | this.fetch());
				break;
			case 5:
				this.a = this.setNZ(this.a | t.read(this.zp()));
				break;
			case 21:
				this.a = this.setNZ(this.a | t.read(this.zpX()));
				break;
			case 13:
				this.a = this.setNZ(this.a | t.read(this.abs()));
				break;
			case 29:
				this.a = this.setNZ(this.a | t.read(this.absX(!0)));
				break;
			case 25:
				this.a = this.setNZ(this.a | t.read(this.absY(!0)));
				break;
			case 1:
				this.a = this.setNZ(this.a | t.read(this.indX()));
				break;
			case 17:
				this.a = this.setNZ(this.a | t.read(this.indY(!0)));
				break;
			case 41:
				this.a = this.setNZ(this.a & this.fetch());
				break;
			case 37:
				this.a = this.setNZ(this.a & t.read(this.zp()));
				break;
			case 53:
				this.a = this.setNZ(this.a & t.read(this.zpX()));
				break;
			case 45:
				this.a = this.setNZ(this.a & t.read(this.abs()));
				break;
			case 61:
				this.a = this.setNZ(this.a & t.read(this.absX(!0)));
				break;
			case 57:
				this.a = this.setNZ(this.a & t.read(this.absY(!0)));
				break;
			case 33:
				this.a = this.setNZ(this.a & t.read(this.indX()));
				break;
			case 49:
				this.a = this.setNZ(this.a & t.read(this.indY(!0)));
				break;
			case 73:
				this.a = this.setNZ(this.a ^ this.fetch());
				break;
			case 69:
				this.a = this.setNZ(this.a ^ t.read(this.zp()));
				break;
			case 85:
				this.a = this.setNZ(this.a ^ t.read(this.zpX()));
				break;
			case 77:
				this.a = this.setNZ(this.a ^ t.read(this.abs()));
				break;
			case 93:
				this.a = this.setNZ(this.a ^ t.read(this.absX(!0)));
				break;
			case 89:
				this.a = this.setNZ(this.a ^ t.read(this.absY(!0)));
				break;
			case 65:
				this.a = this.setNZ(this.a ^ t.read(this.indX()));
				break;
			case 81:
				this.a = this.setNZ(this.a ^ t.read(this.indY(!0)));
				break;
			case 105:
				this.adc(this.fetch());
				break;
			case 101:
				this.adc(t.read(this.zp()));
				break;
			case 117:
				this.adc(t.read(this.zpX()));
				break;
			case 109:
				this.adc(t.read(this.abs()));
				break;
			case 125:
				this.adc(t.read(this.absX(!0)));
				break;
			case 121:
				this.adc(t.read(this.absY(!0)));
				break;
			case 97:
				this.adc(t.read(this.indX()));
				break;
			case 113:
				this.adc(t.read(this.indY(!0)));
				break;
			case 233:
				this.sbc(this.fetch());
				break;
			case 229:
				this.sbc(t.read(this.zp()));
				break;
			case 245:
				this.sbc(t.read(this.zpX()));
				break;
			case 237:
				this.sbc(t.read(this.abs()));
				break;
			case 253:
				this.sbc(t.read(this.absX(!0)));
				break;
			case 249:
				this.sbc(t.read(this.absY(!0)));
				break;
			case 225:
				this.sbc(t.read(this.indX()));
				break;
			case 241:
				this.sbc(t.read(this.indY(!0)));
				break;
			case 201:
				this.compare(this.a, this.fetch());
				break;
			case 197:
				this.compare(this.a, t.read(this.zp()));
				break;
			case 213:
				this.compare(this.a, t.read(this.zpX()));
				break;
			case 205:
				this.compare(this.a, t.read(this.abs()));
				break;
			case 221:
				this.compare(this.a, t.read(this.absX(!0)));
				break;
			case 217:
				this.compare(this.a, t.read(this.absY(!0)));
				break;
			case 193:
				this.compare(this.a, t.read(this.indX()));
				break;
			case 209:
				this.compare(this.a, t.read(this.indY(!0)));
				break;
			case 224:
				this.compare(this.x, this.fetch());
				break;
			case 228:
				this.compare(this.x, t.read(this.zp()));
				break;
			case 236:
				this.compare(this.x, t.read(this.abs()));
				break;
			case 192:
				this.compare(this.y, this.fetch());
				break;
			case 196:
				this.compare(this.y, t.read(this.zp()));
				break;
			case 204:
				this.compare(this.y, t.read(this.abs()));
				break;
			case 36:
				this.bit(t.read(this.zp()));
				break;
			case 44:
				this.bit(t.read(this.abs()));
				break;
			case 169:
				this.a = this.setNZ(this.fetch());
				break;
			case 165:
				this.a = this.setNZ(t.read(this.zp()));
				break;
			case 181:
				this.a = this.setNZ(t.read(this.zpX()));
				break;
			case 173:
				this.a = this.setNZ(t.read(this.abs()));
				break;
			case 189:
				this.a = this.setNZ(t.read(this.absX(!0)));
				break;
			case 185:
				this.a = this.setNZ(t.read(this.absY(!0)));
				break;
			case 161:
				this.a = this.setNZ(t.read(this.indX()));
				break;
			case 177:
				this.a = this.setNZ(t.read(this.indY(!0)));
				break;
			case 162:
				this.x = this.setNZ(this.fetch());
				break;
			case 166:
				this.x = this.setNZ(t.read(this.zp()));
				break;
			case 182:
				this.x = this.setNZ(t.read(this.zpY()));
				break;
			case 174:
				this.x = this.setNZ(t.read(this.abs()));
				break;
			case 190:
				this.x = this.setNZ(t.read(this.absY(!0)));
				break;
			case 160:
				this.y = this.setNZ(this.fetch());
				break;
			case 164:
				this.y = this.setNZ(t.read(this.zp()));
				break;
			case 180:
				this.y = this.setNZ(t.read(this.zpX()));
				break;
			case 172:
				this.y = this.setNZ(t.read(this.abs()));
				break;
			case 188:
				this.y = this.setNZ(t.read(this.absX(!0)));
				break;
			case 133:
				t.write(this.zp(), this.a);
				break;
			case 149:
				t.write(this.zpX(), this.a);
				break;
			case 141:
				t.write(this.abs(), this.a);
				break;
			case 157:
				t.write(this.absX(!1), this.a);
				break;
			case 153:
				t.write(this.absY(!1), this.a);
				break;
			case 129:
				t.write(this.indX(), this.a);
				break;
			case 145:
				t.write(this.indY(!1), this.a);
				break;
			case 134:
				t.write(this.zp(), this.x);
				break;
			case 150:
				t.write(this.zpY(), this.x);
				break;
			case 142:
				t.write(this.abs(), this.x);
				break;
			case 132:
				t.write(this.zp(), this.y);
				break;
			case 148:
				t.write(this.zpX(), this.y);
				break;
			case 140:
				t.write(this.abs(), this.y);
				break;
			case 10:
				this.a = this.asl(this.a);
				break;
			case 6:
				this.rmw(this.zp(), this.aslOp);
				break;
			case 22:
				this.rmw(this.zpX(), this.aslOp);
				break;
			case 14:
				this.rmw(this.abs(), this.aslOp);
				break;
			case 30:
				this.rmw(this.absX(!1), this.aslOp);
				break;
			case 74:
				this.a = this.lsr(this.a);
				break;
			case 70:
				this.rmw(this.zp(), this.lsrOp);
				break;
			case 86:
				this.rmw(this.zpX(), this.lsrOp);
				break;
			case 78:
				this.rmw(this.abs(), this.lsrOp);
				break;
			case 94:
				this.rmw(this.absX(!1), this.lsrOp);
				break;
			case 42:
				this.a = this.rol(this.a);
				break;
			case 38:
				this.rmw(this.zp(), this.rolOp);
				break;
			case 54:
				this.rmw(this.zpX(), this.rolOp);
				break;
			case 46:
				this.rmw(this.abs(), this.rolOp);
				break;
			case 62:
				this.rmw(this.absX(!1), this.rolOp);
				break;
			case 106:
				this.a = this.ror(this.a);
				break;
			case 102:
				this.rmw(this.zp(), this.rorOp);
				break;
			case 118:
				this.rmw(this.zpX(), this.rorOp);
				break;
			case 110:
				this.rmw(this.abs(), this.rorOp);
				break;
			case 126:
				this.rmw(this.absX(!1), this.rorOp);
				break;
			case 230:
				this.rmw(this.zp(), this.incOp);
				break;
			case 246:
				this.rmw(this.zpX(), this.incOp);
				break;
			case 238:
				this.rmw(this.abs(), this.incOp);
				break;
			case 254:
				this.rmw(this.absX(!1), this.incOp);
				break;
			case 198:
				this.rmw(this.zp(), this.decOp);
				break;
			case 214:
				this.rmw(this.zpX(), this.decOp);
				break;
			case 206:
				this.rmw(this.abs(), this.decOp);
				break;
			case 222:
				this.rmw(this.absX(!1), this.decOp);
				break;
			case 232:
				this.x = this.setNZ(this.x + 1 & 255);
				break;
			case 202:
				this.x = this.setNZ(this.x - 1 & 255);
				break;
			case 200:
				this.y = this.setNZ(this.y + 1 & 255);
				break;
			case 136:
				this.y = this.setNZ(this.y - 1 & 255);
				break;
			case 170:
				this.x = this.setNZ(this.a);
				break;
			case 138:
				this.a = this.setNZ(this.x);
				break;
			case 168:
				this.y = this.setNZ(this.a);
				break;
			case 152:
				this.a = this.setNZ(this.y);
				break;
			case 186:
				this.x = this.setNZ(this.sp);
				break;
			case 154:
				this.sp = this.x;
				break;
			case 72:
				this.push(this.a);
				break;
			case 104:
				this.a = this.setNZ(this.pull());
				break;
			case 8:
				this.push(this.status | ve);
				break;
			case 40:
				this.status = this.pull();
				break;
			case 24:
				this.flagC = !1;
				break;
			case 56:
				this.flagC = !0;
				break;
			case 88:
				this.flagI = !1;
				break;
			case 120:
				this.flagI = !0;
				break;
			case 184:
				this.flagV = !1;
				break;
			case 216:
				this.flagD = !1;
				break;
			case 248:
				this.flagD = !0;
				break;
			case 16:
				this.branch(!this.flagN);
				break;
			case 48:
				this.branch(this.flagN);
				break;
			case 80:
				this.branch(!this.flagV);
				break;
			case 112:
				this.branch(this.flagV);
				break;
			case 144:
				this.branch(!this.flagC);
				break;
			case 176:
				this.branch(this.flagC);
				break;
			case 208:
				this.branch(!this.flagZ);
				break;
			case 240:
				this.branch(this.flagZ);
				break;
			case 76:
				this.pc = this.fetch16();
				break;
			case 108: {
				let e = this.fetch16(), n = e & 65280 | e + 1 & 255;
				this.pc = t.read(e) | t.read(n) << 8;
				break;
			}
			case 32: {
				let e = this.fetch16(), t = this.pc - 1 & 65535;
				this.push(t >> 8), this.push(t & 255), this.pc = e;
				break;
			}
			case 96: {
				let e = this.pull();
				this.pc = (e | this.pull() << 8) + 1 & 65535;
				break;
			}
			case 64: {
				this.status = this.pull();
				let e = this.pull();
				this.pc = e | this.pull() << 8;
				break;
			}
			case 0:
				this.pc = this.pc + 1 & 65535, this.interrupt(we, !0);
				break;
			case 234: break;
			case 26:
			case 58:
			case 90:
			case 122:
			case 218:
			case 250: break;
			case 128:
			case 130:
			case 137:
			case 194:
			case 226:
				this.fetch();
				break;
			case 4:
			case 68:
			case 100:
				t.read(this.zp());
				break;
			case 20:
			case 52:
			case 84:
			case 116:
			case 212:
			case 244:
				t.read(this.zpX());
				break;
			case 12:
				t.read(this.abs());
				break;
			case 28:
			case 60:
			case 92:
			case 124:
			case 220:
			case 252:
				t.read(this.absX(!0));
				break;
			case 7:
				this.rmw(this.zp(), this.sloOp);
				break;
			case 23:
				this.rmw(this.zpX(), this.sloOp);
				break;
			case 15:
				this.rmw(this.abs(), this.sloOp);
				break;
			case 31:
				this.rmw(this.absX(!1), this.sloOp);
				break;
			case 27:
				this.rmw(this.absY(!1), this.sloOp);
				break;
			case 3:
				this.rmw(this.indX(), this.sloOp);
				break;
			case 19:
				this.rmw(this.indY(!1), this.sloOp);
				break;
			case 39:
				this.rmw(this.zp(), this.rlaOp);
				break;
			case 55:
				this.rmw(this.zpX(), this.rlaOp);
				break;
			case 47:
				this.rmw(this.abs(), this.rlaOp);
				break;
			case 63:
				this.rmw(this.absX(!1), this.rlaOp);
				break;
			case 59:
				this.rmw(this.absY(!1), this.rlaOp);
				break;
			case 35:
				this.rmw(this.indX(), this.rlaOp);
				break;
			case 51:
				this.rmw(this.indY(!1), this.rlaOp);
				break;
			case 71:
				this.rmw(this.zp(), this.sreOp);
				break;
			case 87:
				this.rmw(this.zpX(), this.sreOp);
				break;
			case 79:
				this.rmw(this.abs(), this.sreOp);
				break;
			case 95:
				this.rmw(this.absX(!1), this.sreOp);
				break;
			case 91:
				this.rmw(this.absY(!1), this.sreOp);
				break;
			case 67:
				this.rmw(this.indX(), this.sreOp);
				break;
			case 83:
				this.rmw(this.indY(!1), this.sreOp);
				break;
			case 103:
				this.rmw(this.zp(), this.rraOp);
				break;
			case 119:
				this.rmw(this.zpX(), this.rraOp);
				break;
			case 111:
				this.rmw(this.abs(), this.rraOp);
				break;
			case 127:
				this.rmw(this.absX(!1), this.rraOp);
				break;
			case 123:
				this.rmw(this.absY(!1), this.rraOp);
				break;
			case 99:
				this.rmw(this.indX(), this.rraOp);
				break;
			case 115:
				this.rmw(this.indY(!1), this.rraOp);
				break;
			case 135:
				t.write(this.zp(), this.a & this.x);
				break;
			case 151:
				t.write(this.zpY(), this.a & this.x);
				break;
			case 143:
				t.write(this.abs(), this.a & this.x);
				break;
			case 131:
				t.write(this.indX(), this.a & this.x);
				break;
			case 167:
				this.lax(t.read(this.zp()));
				break;
			case 183:
				this.lax(t.read(this.zpY()));
				break;
			case 175:
				this.lax(t.read(this.abs()));
				break;
			case 191:
				this.lax(t.read(this.absY(!0)));
				break;
			case 163:
				this.lax(t.read(this.indX()));
				break;
			case 179:
				this.lax(t.read(this.indY(!0)));
				break;
			case 199:
				this.rmw(this.zp(), this.dcpOp);
				break;
			case 215:
				this.rmw(this.zpX(), this.dcpOp);
				break;
			case 207:
				this.rmw(this.abs(), this.dcpOp);
				break;
			case 223:
				this.rmw(this.absX(!1), this.dcpOp);
				break;
			case 219:
				this.rmw(this.absY(!1), this.dcpOp);
				break;
			case 195:
				this.rmw(this.indX(), this.dcpOp);
				break;
			case 211:
				this.rmw(this.indY(!1), this.dcpOp);
				break;
			case 231:
				this.rmw(this.zp(), this.iscOp);
				break;
			case 247:
				this.rmw(this.zpX(), this.iscOp);
				break;
			case 239:
				this.rmw(this.abs(), this.iscOp);
				break;
			case 255:
				this.rmw(this.absX(!1), this.iscOp);
				break;
			case 251:
				this.rmw(this.absY(!1), this.iscOp);
				break;
			case 227:
				this.rmw(this.indX(), this.iscOp);
				break;
			case 243:
				this.rmw(this.indY(!1), this.iscOp);
				break;
			case 11:
			case 43:
				this.a = this.setNZ(this.a & this.fetch()), this.flagC = this.flagN;
				break;
			case 75:
				this.a = this.lsr(this.a & this.fetch());
				break;
			case 107:
				this.arr(this.fetch());
				break;
			case 203: {
				let e = (this.a & this.x) - this.fetch();
				this.flagC = e >= 0, this.x = this.setNZ(e & 255);
				break;
			}
			case 235:
				this.sbc(this.fetch());
				break;
			case 139:
				this.a = this.setNZ((this.a | De) & this.x & this.fetch());
				break;
			case 171:
				this.lax((this.a | De) & this.fetch());
				break;
			case 187: {
				let e = t.read(this.absY(!0)) & this.sp;
				this.a = this.x = this.sp = this.setNZ(e);
				break;
			}
			case 159:
				this.storeAndHigh(this.fetch16(), this.y, this.a & this.x);
				break;
			case 147:
				this.storeAndHigh(this.indirectBaseY(), this.y, this.a & this.x);
				break;
			case 158:
				this.storeAndHigh(this.fetch16(), this.y, this.x);
				break;
			case 156:
				this.storeAndHigh(this.fetch16(), this.x, this.y);
				break;
			case 155:
				this.sp = this.a & this.x, this.storeAndHigh(this.fetch16(), this.y, this.sp);
				break;
			default: return !1;
		}
		return !0;
	}
}, ke = 13, Ae = [
	"DEL",
	"SEQ",
	"PRG",
	"USR",
	"REL"
];
function je(e) {
	let t = e.length;
	for (; t > 0 && e[t - 1] === 160;) t--;
	return e.slice(0, t);
}
function x(e) {
	return Uint8Array.from(e.toUpperCase(), (e) => {
		let t = e.charCodeAt(0);
		return t === ke || t >= 32 && t < 91 ? t : 63;
	});
}
//#endregion
//#region src/disk/d64.ts
var S = 18, Me = 0, Ne = 1, Pe = 32, Fe = 144, Ie = 162, Le = 16, Re = 802, ze = /* @__PURE__ */ new Map([
	[174848, 35],
	[175531, 35],
	[196608, 40],
	[197376, 40]
]);
function Be(e) {
	return e <= 17 ? 21 : e <= 24 ? 19 : e <= 30 ? 18 : 17;
}
var C = class {
	data;
	tracks;
	trackOffsets = [];
	static isD64Size(e) {
		return ze.has(e);
	}
	constructor(e) {
		this.data = e;
		let t = ze.get(e.length);
		if (t === void 0) throw Error(`Not a D64 image (${e.length} bytes)`);
		this.tracks = t;
		let n = 0;
		for (let e = 1; e <= t; e++) this.trackOffsets[e] = n, n += Be(e) * 256;
	}
	get name() {
		return je(this.requireSector(S, Me).slice(Fe, 160));
	}
	get id() {
		return this.requireSector(S, Me).slice(Ie, 167);
	}
	get bytes() {
		return this.data.slice();
	}
	writeSector(e, t, n) {
		e < 1 || e > this.tracks || t < 0 || t >= Be(e) || this.data.set(n.subarray(0, 256), this.trackOffsets[e] + t * 256);
	}
	get freeBlocks() {
		let e = this.requireSector(S, Me), t = 0;
		for (let n = 1; n <= Math.min(this.tracks, 35); n++) n !== S && (t += e[4 * n]);
		return t;
	}
	readSector(e, t) {
		if (e < 1 || e > this.tracks || t < 0 || t >= Be(e)) return null;
		let n = this.trackOffsets[e] + t * 256;
		return this.data.slice(n, n + 256);
	}
	files() {
		let e = [];
		for (let t of this.chain(S, Ne)) for (let n = 0; n < 256; n += Pe) {
			let r = t[n + 2];
			r !== 0 && e.push({
				type: r,
				track: t[n + 3],
				sector: t[n + 4],
				name: je(t.slice(n + 5, n + 5 + Le)),
				blocks: t[n + 30] | t[n + 31] << 8
			});
		}
		return e;
	}
	readFile(e) {
		let t = [], n = 0;
		for (let r of this.chain(e.track, e.sector)) {
			let e = r[0] === 0 ? Math.max(r[1] + 1, 2) : 256, i = r.subarray(2, e);
			t.push(i), n += i.length;
		}
		let r = new Uint8Array(n), i = 0;
		for (let e of t) r.set(e, i), i += e.length;
		return r;
	}
	*chain(e, t) {
		for (let n = 0; e !== 0 && n < Re; n++) {
			let n = this.readSector(e, t);
			if (!n) return;
			yield n, e = n[0], t = n[1];
		}
	}
	requireSector(e, t) {
		let n = this.readSector(e, t);
		if (!n) throw Error(`Sector ${e}/${t} is missing`);
		return n;
	}
}, Ve = 174848, He = 256, w = 254, T = 18, Ue = 130;
function E(e) {
	return e <= 17 ? 21 : e <= 24 ? 19 : e <= 30 ? 18 : 17;
}
function We(e, t) {
	let n = 0;
	for (let t = 1; t < e; t++) n += E(t) * He;
	return n + t * He;
}
function Ge(e, t, n) {
	e.fill(160, t, t + 16), e.set((typeof n == "string" ? x(n) : n).subarray(0, 16), t);
}
function Ke(e) {
	if (e instanceof C) return e;
	let t = e.files().map((t) => ({
		name: t.name,
		data: e.readFile(t),
		type: t.type
	}));
	return new C(qe(e.name, "PR 2A", t));
}
function qe(e, t, n) {
	let r = new Uint8Array(Ve), i = We(T, 0);
	r[i] = T, r[i + 1] = 1, r[i + 2] = 65;
	for (let e = 1; e <= 35; e++) {
		let t = i + 4 * e;
		r[t] = E(e);
		for (let n = 0; n < E(e); n++) r[t + 1 + (n >> 3)] |= 1 << (n & 7);
	}
	let a = (e, t) => {
		let n = i + 4 * e;
		r[n + 1 + (t >> 3)] &= ~(1 << (t & 7)), r[n]--;
	};
	Ge(r, i + 144, e), r.fill(160, i + 160, i + 171), r.set(x(t), i + 162), r[i + 164] = 160, a(T, 0);
	let o = 1, s = 0, c = () => {
		if (o > 35) throw Error("Files do not fit on a D64");
		let e = {
			track: o,
			sector: s
		};
		return a(o, s), ++s === E(o) && (s = 0, o = o + 1 === T ? o + 2 : o + 1), e;
	}, l = Math.max(1, Math.ceil(n.length / 8)), u = (e) => We(T, 1 + e * 3);
	for (let e = 0; e < l; e++) {
		let t = u(e), n = e === l - 1;
		r[t] = n ? 0 : T, r[t + 1] = n ? 255 : 1 + (e + 1) * 3, a(T, 1 + e * 3);
	}
	return n.forEach((e, t) => {
		let n = Math.max(1, Math.ceil(e.data.length / w)), i = Array.from({ length: n }, c);
		i.forEach((t, n) => {
			let a = We(t.track, t.sector), o = e.data.subarray(n * w, (n + 1) * w);
			r.set(o, a + 2);
			let s = i[n + 1];
			r[a] = s ? s.track : 0, r[a + 1] = s ? s.sector : o.length + 1;
		});
		let a = u(Math.floor(t / 8)) + t % 8 * 32;
		r[a + 2] = e.type ?? Ue, r[a + 3] = i[0].track, r[a + 4] = i[0].sector, Ge(r, a + 5, e.name), r[a + 30] = n & 255, r[a + 31] = n >> 8;
	}), r;
}
//#endregion
//#region src/disk/iec-traps.ts
var Je = 144, Ye = 64, Xe = 128, Ze = 57344, Qe = 76, $e = 40, et = {
	second: 65427,
	tksa: 65430,
	acptr: 65445,
	ciout: 65448,
	untlk: 65451,
	unlsn: 65454,
	listen: 65457,
	talk: 65460
}, tt = class {
	cpu;
	bus;
	drive;
	handlers = /* @__PURE__ */ new Map();
	isTrapAddress = /* @__PURE__ */ new Uint8Array(65536);
	driveAddressed = !1;
	constructor(e, t, n, r) {
		this.cpu = e, this.bus = t, this.drive = n;
		let i = {
			listen: () => this.address(() => this.drive.listen()),
			talk: () => this.address(() => this.drive.talk()),
			second: () => this.driveAddressed && this.drive.secondaryAfterListen(this.cpu.a),
			tksa: () => this.driveAddressed && this.drive.secondaryAfterTalk(this.cpu.a),
			ciout: () => this.driveAddressed && this.drive.receive(this.cpu.a),
			acptr: () => this.receiveByte(),
			unlsn: () => this.drive.unlisten(),
			untlk: () => this.drive.untalk()
		};
		for (let [e, t] of Object.entries(et)) {
			let n = t - Ze;
			if (r[n] !== Qe) continue;
			let a = r[n + 1] | r[n + 2] << 8;
			this.handlers.set(a, i[e]), this.isTrapAddress[a] = 1;
		}
	}
	shouldTrap(e) {
		return this.isTrapAddress[e] === 1 && this.bus.kernalVisible;
	}
	run(e) {
		return this.handlers.get(e)?.(), this.cpu.flagC = !1, this.cpu.returnFromSubroutine(), $e;
	}
	address(e) {
		this.driveAddressed = (this.cpu.a & 31) === this.drive.deviceNumber, this.driveAddressed ? e() : this.setStatus(Xe);
	}
	receiveByte() {
		let e = this.driveAddressed ? this.drive.send() : null;
		e ? (this.cpu.a = e.value, this.cpu.flagZ = e.value === 0, this.cpu.flagN = !!(e.value & 128), e.eoi && this.setStatus(Ye)) : (this.cpu.a = 0, this.setStatus(66));
	}
	setStatus(e) {
		this.bus.ram[Je] |= e;
	}
}, D = 15, nt = 0, rt = 1, it = 41, at = 96, ot = 224, st = 240, ct = 13, O = 34, k = 32, lt = 18, ut = "CBM DOS V2.6 1541", dt = "345678CDEFGH", ft = 1280, pt = {
	0: " OK",
	20: "READ ERROR",
	26: "WRITE PROTECT ON",
	31: "SYNTAX ERROR",
	62: "FILE NOT FOUND",
	70: "NO CHANNEL",
	66: "ILLEGAL TRACK OR SECTOR",
	74: "DRIVE NOT READY",
	73: ut
}, mt = (e) => String(e).padStart(2, "0"), ht = class {
	deviceNumber;
	media = null;
	onUnsupported = () => {};
	channels = /* @__PURE__ */ new Map();
	listening = !1;
	talking = !1;
	listenSecondary = -1;
	talkChannel = -1;
	incoming = [];
	statusMessage = /* @__PURE__ */ new Uint8Array();
	memoryReadReply = null;
	constructor(e = 8) {
		this.deviceNumber = e, this.reset();
	}
	reset() {
		this.channels.clear(), this.listening = this.talking = !1, this.listenSecondary = this.talkChannel = -1, this.incoming = [], this.memoryReadReply = null, this.setStatus(73);
	}
	insert(e) {
		this.media = e, this.channels.clear(), this.setStatus(0);
	}
	listen() {
		this.listening = !0, this.talking = !1, this.listenSecondary = -1, this.incoming = [];
	}
	talk() {
		this.talking = !0, this.listening = !1, this.talkChannel = -1;
	}
	secondaryAfterListen(e) {
		let t = e & 15;
		switch (e & 240) {
			case ot:
				this.close(t), this.listenSecondary = -1;
				break;
			case st:
			case at: this.listenSecondary = e, this.incoming = [];
		}
	}
	secondaryAfterTalk(e) {
		this.talkChannel = e & 15;
	}
	receive(e) {
		this.listening && this.listenSecondary >= 0 && this.incoming.length < 256 && this.incoming.push(e);
	}
	send() {
		if (!this.talking || this.talkChannel < 0) return null;
		if (this.talkChannel === D) return this.sendStatusByte();
		let e = this.channels.get(this.talkChannel);
		if (!e || e.data.length === 0) return null;
		if (e.isBuffer) {
			let t = e.data[e.position], n = e.position === 255;
			return e.position = e.position + 1 & 255, {
				value: t,
				eoi: n
			};
		}
		return e.position >= e.data.length ? null : {
			value: e.data[e.position++],
			eoi: e.position === e.data.length
		};
	}
	unlisten() {
		if (this.listening && this.listenSecondary >= 0) {
			let e = this.listenSecondary & 15, t = Uint8Array.from(this.incoming);
			(this.listenSecondary & 240) === st ? e === D ? this.executeCommand(t) : this.open(e, t) : e === D ? this.executeCommand(t) : this.write(e, t);
		}
		this.listening = !1, this.listenSecondary = -1, this.incoming = [];
	}
	untalk() {
		this.talking = !1, this.talkChannel = -1;
	}
	open(e, t) {
		if (e === rt) {
			this.setStatus(26);
			return;
		}
		let [n, ...r] = xt(bt(t));
		if (n[0] === 35) {
			this.channels.set(e, {
				data: /* @__PURE__ */ new Uint8Array(256),
				position: 0,
				isBuffer: !0
			}), this.setStatus(0);
			return;
		}
		if (!this.media) {
			this.setStatus(74);
			return;
		}
		if (r.some((e) => e[0] === 87 || e[0] === 65)) {
			this.setStatus(26);
			return;
		}
		let i = null;
		if (n[0] === 36) i = this.directoryListing(n.subarray(1));
		else {
			let e = this.media.files().find((e) => St(n, e.name));
			e && (i = this.media.readFile(e));
		}
		i ? (this.channels.set(e, {
			data: i,
			position: 0,
			isBuffer: !1
		}), this.setStatus(0)) : (this.channels.delete(e), this.setStatus(62));
	}
	close(e) {
		e === D ? this.channels.clear() : this.channels.delete(e);
	}
	write(e, t) {
		let n = this.channels.get(e);
		if (!n?.isBuffer) this.setStatus(e === nt || !n ? 70 : 26);
		else for (let e of t) n.data[n.position] = e, n.position = n.position + 1 & 255;
	}
	executeCommand(e) {
		let t = e.length;
		for (; t > 0 && e[t - 1] === ct;) t--;
		let n = e.subarray(0, t);
		if (n.length === 0) return;
		let r = String.fromCharCode(...n);
		if (r.startsWith("M-R")) return this.memoryRead(n);
		if (r.startsWith("M-W")) return this.setStatus(0);
		if (r.startsWith("M-E")) return this.refuseDriveCode(n[3] | n[4] << 8);
		let i = dt.indexOf(r[1]);
		if (r[0] === "U" && i >= 0) return this.refuseDriveCode(ft + i % 6 * 3);
		if (r[0] === "&") return this.refuseDriveCode(-1);
		if (/^U[1A]/.test(r) || r.startsWith("B-R")) return this.blockRead(r);
		if (r.startsWith("B-P")) return this.bufferPointer(r);
		if (r.startsWith("B-A") || r.startsWith("B-F")) return this.setStatus(0);
		if (/^U[2B]/.test(r) || r.startsWith("B-W")) return this.setStatus(26);
		if (/^U[IJ:]/.test(r)) return this.channels.clear(), this.setStatus(73);
		if (r[0] === "I") return this.setStatus(this.media ? 0 : 74);
		if ("NSRCV".includes(r[0])) return this.setStatus(26);
		this.setStatus(31);
	}
	refuseDriveCode(e) {
		let t = e >= 0 ? ` at $${vt(e)}` : "";
		this.onUnsupported(`The program tried to run its own code inside the disk drive${t}, which isn't emulated.`), this.setStatus(0);
	}
	blockRead(e) {
		let [t, , n, r] = yt(e), i = this.channels.get(t);
		if (!i?.isBuffer || n === void 0 || r === void 0) return this.setStatus(i ? 31 : 70);
		if (!this.media) return this.setStatus(74);
		let a = this.media.readSector(n, r);
		if (!a) return this.setStatus(66, n, r);
		i.data.set(a), i.position = +!!e.startsWith("B-R"), this.setStatus(0);
	}
	bufferPointer(e) {
		let [t, n] = yt(e), r = this.channels.get(t);
		if (!r?.isBuffer || n === void 0) return this.setStatus(70);
		r.position = n & 255, this.setStatus(0);
	}
	memoryRead(e) {
		let t = e.length > 5 ? e[5] || 256 : 1;
		this.memoryReadReply = new Uint8Array(t);
	}
	setStatus(e, t = 0, n = 0) {
		this.memoryReadReply = null;
		let r = `${mt(e)},${pt[e]},${mt(t)},${mt(n)}\r`;
		this.statusMessage = x(r);
	}
	sendStatusByte() {
		if (this.memoryReadReply) {
			let e = this.memoryReadReply, t = e[0];
			return this.memoryReadReply = e.length > 1 ? e.subarray(1) : null, {
				value: t,
				eoi: this.memoryReadReply === null
			};
		}
		let e = this.statusMessage, t = e[0];
		return e.length > 1 ? (this.statusMessage = e.subarray(1), {
			value: t,
			eoi: !1
		}) : (this.setStatus(0), {
			value: t,
			eoi: !0
		});
	}
	directoryListing(e) {
		let t = this.media, n = [1, 8], r = (e, t) => {
			n.push(1, 1, e & 255, e >> 8, ...t, 0);
		}, i = Array(16).fill(k);
		t.name.forEach((e, t) => i[t] = e === 160 ? k : e);
		let a = [...t.id].map((e) => e === 160 ? k : e);
		r(0, [
			lt,
			O,
			...i,
			O,
			k,
			...a
		]);
		let o = _t(e);
		for (let e of t.files()) o.length > 0 && !St(o, e.name) || r(e.blocks, gt(e));
		return r(t.freeBlocks, [...x("BLOCKS FREE."), ...Array(13).fill(k)]), n.push(0, 0), Uint8Array.from(n);
	}
};
function gt(e) {
	let t = e.blocks < 10 ? 3 : e.blocks < 100 ? 2 : 1, n = Array(t).fill(k);
	return n.push(O, ...e.name, O), n.push(...Array(16 - e.name.length + 1).fill(k)), n[n.length - 1] = e.type & 128 ? k : 42, n.push(...x(Ae[e.type & 7] ?? "???")), n.push(e.type & 64 ? 60 : k), n;
}
function _t(e) {
	let t = e.indexOf(58);
	return t >= 0 ? e.subarray(t + 1) : e.every((e) => e >= 48 && e <= 57) ? e.subarray(e.length) : e;
}
function vt(e) {
	return e.toString(16).padStart(4, "0").toUpperCase();
}
function yt(e) {
	return (e.replace(/^(U.|B-.)/, "").match(/\d+/g) ?? []).map(Number);
}
function bt(e) {
	let t = 0;
	e[t] === 64 && t++;
	let n = e.indexOf(58);
	return n >= 0 && n <= t + 1 && e[0] !== 36 && (t = n + 1), e.subarray(t, Math.min(e.length, t + it));
}
function xt(e) {
	let t = [], n = 0;
	for (let r = 0; r <= e.length; r++) (r === e.length || e[r] === 44) && (t.push(e.subarray(n, r)), n = r + 1);
	return t;
}
function St(e, t) {
	for (let n = 0; n < e.length; n++) {
		if (e[n] === 42) return !0;
		if (n >= t.length || e[n] !== 63 && e[n] !== t[n]) return !1;
	}
	return e.length === t.length;
}
var Ct = .5, wt = class {
	times = [-Infinity];
	values = [0];
	get latest() {
		return this.values[this.values.length - 1];
	}
	set(e, t) {
		if (t === this.latest) return;
		let n = this.times.length - 1;
		e <= this.times[n] ? this.values[n] = t : (this.times.push(e), this.values.push(t));
	}
	at(e) {
		let t = 0;
		for (; t + 1 < this.times.length && this.times[t + 1] <= e;) t++;
		return t > 0 && (this.times.splice(0, t), this.values.splice(0, t)), this.values[0];
	}
	reset(e) {
		this.times = [-Infinity], this.values = [e];
	}
}, Tt = class {
	c64Side = new wt();
	driveSide = new wt();
	driveConnected = !1;
	reset() {
		this.c64Side.reset(this.c64Side.latest), this.driveSide.reset(0);
	}
	setC64Pulls(e, t) {
		this.c64Side.set(e, t);
	}
	setDriveOutputs(e, t) {
		this.driveSide.set(e, t);
	}
	linesForC64(e) {
		return Et(this.c64Side.latest, this.driveConnected ? this.driveSide.at(e) : null);
	}
	linesForDrive(e) {
		return Et(this.c64Side.at(e), this.driveSide.latest);
	}
};
function Et(e, t) {
	let n = !!(e & 1), r = !!(e & 2), i = !!(e & 4);
	return t !== null && (r ||= !!(t & 2), i ||= !!(t & 4) || n !== !!(t & 8)), {
		atnLow: n,
		clkLow: r,
		dataLow: i
	};
}
//#endregion
//#region src/drive/gcr.ts
var A = [
	10,
	11,
	18,
	19,
	14,
	15,
	22,
	23,
	9,
	25,
	26,
	27,
	13,
	29,
	30,
	21
], j = (/* @__PURE__ */ new Int8Array(32)).fill(-1);
A.forEach((e, t) => j[e] = t);
var M = 255, N = 5, Dt = 85, Ot = 8, kt = 7, At = 15, jt = [
	6250,
	6666,
	7142,
	7692
], Mt = [
	32,
	30,
	28,
	26
];
function Nt(e) {
	return e <= 17 ? 3 : e <= 24 ? 2 : +(e <= 30);
}
function Pt(e) {
	return [
		17,
		18,
		19,
		21
	][Nt(e)];
}
function Ft(e) {
	let t = new Uint8Array(e.length / 4 * 5);
	for (let n = 0, r = 0; n < e.length; n += 4, r += 5) {
		let i = 0n;
		for (let t = 0; t < 4; t++) {
			let r = e[n + t];
			i = i << 10n | BigInt(A[r >> 4]) << 5n | BigInt(A[r & 15]);
		}
		for (let e = 4; e >= 0; e--) t[r + e] = Number(i & 255n), i >>= 8n;
	}
	return t;
}
function It(e) {
	let t = new Uint8Array(e.length / 5 * 4);
	for (let n = 0, r = 0; n < e.length; n += 5, r += 4) {
		let i = 0n;
		for (let t = 0; t < 5; t++) i = i << 8n | BigInt(e[n + t]);
		for (let e = 3; e >= 0; e--) {
			let n = j[Number(i & 31n)], a = j[Number(i >> 5n & 31n)];
			if (n < 0 || a < 0) return null;
			t[r + e] = a << 4 | n, i >>= 10n;
		}
	}
	return t;
}
function Lt(e) {
	let t = 0;
	for (let n = 0; n < e.length; n++) t ^= e[n];
	return t;
}
function Rt(e, t, n, r) {
	let i = Pt(e), a = jt[Nt(e)], o = Math.floor((a - i * 354) / i), s = new Uint8Array(a).fill(Dt), c = 0;
	for (let a = 0; a < i; a++) {
		s.fill(M, c, c + N), c += N;
		let i = a ^ e ^ r ^ n;
		s.set(Ft([
			Ot,
			i,
			a,
			e,
			r,
			n,
			At,
			At
		]), c), c += 19, s.fill(M, c, c + N), c += N;
		let l = t(a), u = /* @__PURE__ */ new Uint8Array(260);
		u[0] = kt, u.set(l, 1), u[257] = Lt(l), s.set(Ft(u), c), c += 325 + o;
	}
	return s;
}
function zt(e, t, n) {
	let r = new Uint8Array(n);
	for (let i = 0; i < n; i++) r[i] = e[(t + i) % e.length];
	return r;
}
function Bt(e) {
	let t = /* @__PURE__ */ new Map(), n = -1;
	for (let r = 0; r < e.length; r++) {
		if (e[r] !== M || e[(r + 1) % e.length] === M || e[(r + e.length - 1) % e.length] !== M) continue;
		let i = (r + 1) % e.length, a = It(zt(e, i, 5));
		if (a) {
			if (a[0] === Ot) {
				let t = It(zt(e, i, 10));
				n = t ? t[2] : -1;
			} else if (a[0] === kt && n >= 0) {
				let r = It(zt(e, i, 325));
				r && !t.has(n) && t.set(n, r.slice(1, 257)), n = -1;
			}
		}
	}
	return t;
}
var Vt = class e {
	halfTracks = Array(85).fill(null);
	writeProtected = !0;
	written = /* @__PURE__ */ new Set();
	static fromD64(t) {
		let n = new e(), [r, i] = t.id;
		for (let e = 1; e <= t.tracks; e++) n.halfTracks[e * 2] = Rt(e, (n) => t.readSector(e, n), r, i);
		return n;
	}
	markWritten(e) {
		this.written.add(e);
	}
	get modified() {
		return this.written.size > 0;
	}
	writeChangesTo(e) {
		for (let t of this.written) {
			let n = this.halfTracks[t];
			if (!n || t % 2 != 0) continue;
			let r = t / 2;
			for (let [t, i] of Bt(n)) e.writeSector(r, t, i);
		}
		this.written.clear();
	}
}, Ht = 3, Ut = 4, Wt = 8, Gt = 16, Kt = 5, qt = 128, Jt = 2, Yt = 36, Xt = 255, Zt = 3e5, Qt = class {
	halfTrack = Yt;
	motorOn = !1;
	ledOn = !1;
	onByteReady = () => {};
	writeControl = {
		writing: () => !1,
		byteToWrite: () => 0
	};
	disk = null;
	position = 0;
	cycleBudget = 0;
	density = 3;
	stepperPhase = 0;
	currentByte = 0;
	inSync = !1;
	swapCycles = 0;
	insert(e) {
		this.disk = e, this.swapCycles = Zt, this.inSync = !1;
	}
	get hasDisk() {
		return this.disk !== null;
	}
	get dataByte() {
		return this.currentByte;
	}
	get portBPins() {
		let e = 111;
		this.inSync || (e |= qt);
		let t = this.disk !== null && !this.disk.writeProtected;
		return this.swapCycles > 0 && !(this.swapCycles >> 16 & 1) && (t = !t), t && (e |= Gt), e;
	}
	setControl(e) {
		let t = e & Ht, n = t - this.stepperPhase & 3;
		n === 1 ? this.halfTrack = Math.min(84, this.halfTrack + 1) : n === 3 && (this.halfTrack = Math.max(Jt, this.halfTrack - 1)), this.stepperPhase = t, this.motorOn = (e & Ut) !== 0, this.ledOn = (e & Wt) !== 0, this.density = e >> Kt & 3;
	}
	tick(e) {
		if (this.swapCycles > 0 && (this.swapCycles = Math.max(0, this.swapCycles - e)), !this.motorOn) return;
		this.cycleBudget += e;
		let t = Mt[this.density];
		for (; this.cycleBudget >= t;) this.cycleBudget -= t, this.nextByte();
	}
	nextByte() {
		let e = this.disk, t = e?.halfTracks[this.halfTrack];
		if (!e || !t) {
			this.inSync = !1, this.currentByte = 0;
			return;
		}
		if (this.position = (this.position + 1) % t.length, this.writeControl.writing() && !e.writeProtected) {
			t[this.position] = this.writeControl.byteToWrite(), e.markWritten(this.halfTrack), this.inSync = !1, this.onByteReady();
			return;
		}
		let n = t[this.position], r = t[(this.position + t.length - 1) % t.length], i = t[(this.position + 1) % t.length];
		this.inSync = n === Xt && (r === Xt || i === Xt), this.currentByte = n, this.inSync || this.onByteReady();
	}
}, $t = 0, en = 1, tn = 2, nn = 3, rn = 4, an = 5, on = 6, sn = 7, cn = 8, ln = 9, un = 10, dn = 11, fn = 12, pn = 13, mn = 14, hn = 15, gn = 128, _n = 1, vn = 2, yn = 64, bn = 1, xn = 16, Sn = 7, Cn = 6, wn = class {
	ports;
	orb = 0;
	ora = 0;
	ddrb = 0;
	ddra = 0;
	paLatch = 255;
	pbLatch = 255;
	t1Counter = 65535;
	t1Latch = 65535;
	t1Armed = !1;
	t2Counter = 65535;
	t2LatchLow = 255;
	t2Armed = !1;
	shift = 0;
	acr = 0;
	pcr = 0;
	ifr = 0;
	ier = 0;
	ca1 = !0;
	cb1 = !0;
	constructor(e = {}) {
		this.ports = e;
	}
	reset() {
		this.orb = this.ora = this.ddrb = this.ddra = 0, this.t1Armed = this.t2Armed = !1, this.acr = this.pcr = this.ifr = this.ier = 0, this.shift = 0, this.ports.onOutputChange?.();
	}
	get irq() {
		return !!(this.ifr & this.ier & 127);
	}
	get portAOutput() {
		return (this.ora | ~this.ddra) & 255;
	}
	get portBOutput() {
		return (this.orb | ~this.ddrb) & 255;
	}
	get ca2High() {
		return (this.pcr >> 1 & 7) === Sn;
	}
	get cb2High() {
		return (this.pcr >> 5 & 7) === Sn;
	}
	get cb2Low() {
		return (this.pcr >> 5 & 7) === Cn;
	}
	setCa1(e) {
		e !== this.ca1 && (this.ca1 = e, e === ((this.pcr & bn) !== 0) && (this.acr & _n && (this.paLatch = this.readPinsA()), this.ifr |= 2));
	}
	setCb1(e) {
		e !== this.cb1 && (this.cb1 = e, e === ((this.pcr & xn) !== 0) && (this.acr & vn && (this.pbLatch = this.readPinsB()), this.ifr |= 16));
	}
	pulseCa1() {
		let e = (this.pcr & bn) !== 0;
		this.setCa1(!e), this.setCa1(e);
	}
	tick(e) {
		this.tickTimer1(e), this.tickTimer2(e);
	}
	read(e) {
		switch (e & 15) {
			case $t: return this.ifr &= -25, this.readPortB();
			case en: return this.ifr &= -4, this.readPortA();
			case hn: return this.readPortA();
			case tn: return this.ddrb;
			case nn: return this.ddra;
			case rn: return this.ifr &= -65, this.t1Value & 255;
			case an: return this.t1Value >> 8;
			case on: return this.t1Latch & 255;
			case sn: return this.t1Latch >> 8;
			case cn: return this.ifr &= -33, this.t2Counter & 255;
			case ln: return this.t2Counter >> 8;
			case un: return this.shift;
			case dn: return this.acr;
			case fn: return this.pcr;
			case pn: return this.ifr | (this.irq ? gn : 0);
			case mn:
			default: return this.ier | gn;
		}
	}
	write(e, t) {
		switch (e & 15) {
			case $t:
				this.orb = t, this.ifr &= -25, this.ports.onOutputChange?.();
				break;
			case en:
				this.ifr &= -4, this.ora = t, this.ports.onOutputChange?.();
				break;
			case hn:
				this.ora = t, this.ports.onOutputChange?.();
				break;
			case tn:
				this.ddrb = t, this.ports.onOutputChange?.();
				break;
			case nn:
				this.ddra = t, this.ports.onOutputChange?.();
				break;
			case rn:
			case on:
				this.t1Latch = this.t1Latch & 65280 | t;
				break;
			case an:
				this.t1Latch = this.t1Latch & 255 | t << 8, this.t1Counter = this.t1Latch, this.ifr &= -65, this.t1Armed = !0;
				break;
			case sn:
				this.t1Latch = this.t1Latch & 255 | t << 8, this.ifr &= -65;
				break;
			case cn:
				this.t2LatchLow = t;
				break;
			case ln:
				this.t2Counter = this.t2LatchLow | t << 8, this.ifr &= -33, this.t2Armed = !0;
				break;
			case un:
				this.shift = t;
				break;
			case dn:
				this.acr = t;
				break;
			case fn:
				this.pcr = t, this.ports.onOutputChange?.();
				break;
			case pn:
				this.ifr &= ~t & 127;
				break;
			case mn:
			default: t & gn ? this.ier |= t & 127 : this.ier &= ~t & 127;
		}
	}
	readPinsA() {
		return this.portAOutput & (this.ports.readPortA?.() ?? 255);
	}
	readPinsB() {
		return this.portBOutput & (this.ports.readPortB?.() ?? 255);
	}
	readPortA() {
		return this.acr & _n ? this.paLatch : this.readPinsA();
	}
	readPortB() {
		let e = this.acr & vn ? this.pbLatch : this.readPinsB();
		return this.orb & this.ddrb | e & ~this.ddrb & 255;
	}
	tickTimer1(e) {
		if (e <= 0) return;
		if (this.acr & yn) {
			let t = this.t1Counter < 0 ? this.t1Latch + 2 : this.t1Counter + 1;
			if (e < t) {
				this.t1Counter = this.t1Counter < 0 ? this.t1Latch - (e - 1) : this.t1Counter - e;
				return;
			}
			let n = (e - t) % (this.t1Latch + 2);
			this.t1Counter = n === 0 ? -1 : this.t1Latch - (n - 1), this.ifr |= 64;
			return;
		}
		let t = (this.t1Counter < 0 ? 65535 : this.t1Counter) - e;
		t < 0 && this.t1Armed && (this.ifr |= 64, this.t1Armed = !1), this.t1Counter = (t % 65536 + 65536) % 65536;
	}
	get t1Value() {
		return this.t1Counter < 0 ? 65535 : this.t1Counter;
	}
	tickTimer2(e) {
		let t = this.t2Counter - e;
		t < 0 && this.t2Armed && (this.ifr |= 32, this.t2Armed = !1), this.t2Counter = (t % 65536 + 65536) % 65536;
	}
}, Tn = 1e6, En = 985248, Dn = 2048, On = 16384, kn = 6144, An = 7168, jn = 32768, Mn = 1, Nn = 2, Pn = 4, Fn = 8, In = 16, Ln = 128, Rn = class {
	bus;
	cpu;
	via1;
	via2;
	mechanics = new Qt();
	time = 0;
	c64CyclesPerDriveCycle = En / Tn;
	ram = new Uint8Array(Dn);
	rom;
	instructionStart = 0;
	constructor(e, t) {
		if (this.bus = t, e.length !== On) throw Error(`1541 ROM must be ${On} bytes, got ${e.length}`);
		this.rom = e;
		let n = {
			read: (e) => this.read(e),
			write: (e, t) => this.write(e, t)
		};
		this.cpu = new Oe(n), this.via1 = new wn({
			readPortB: () => this.serialPins(),
			onOutputChange: () => this.publishSerialOutputs()
		}), this.via2 = new wn({
			readPortA: () => this.mechanics.dataByte,
			readPortB: () => this.mechanics.portBPins,
			onOutputChange: () => this.mechanics.setControl(this.via2.portBOutput)
		}), this.mechanics.onByteReady = () => {
			this.via2.pulseCa1(), this.via2.ca2High && this.cpu.setOverflow();
		}, this.mechanics.writeControl = {
			writing: () => this.via2.cb2Low,
			byteToWrite: () => this.via2.portAOutput
		}, this.reset();
	}
	get motorOn() {
		return this.mechanics.motorOn;
	}
	get ledOn() {
		return this.mechanics.ledOn;
	}
	setC64ClockRate(e) {
		this.c64CyclesPerDriveCycle = e / Tn;
	}
	reset() {
		this.via1.reset(), this.via2.reset(), this.cpu.reset();
	}
	insert(e) {
		this.mechanics.insert(e);
	}
	runUntil(e) {
		for (;;) {
			this.cpu.irqLine = this.via1.irq || this.via2.irq;
			let t = (this.cpu.nextStepCycles - 1) * this.c64CyclesPerDriveCycle;
			if (this.time + t > e) return;
			this.instructionStart = this.time, this.updateAtnInput(), this.cpu.irqLine = this.via1.irq || this.via2.irq;
			let n = this.cpu.step();
			this.via1.tick(n), this.via2.tick(n), this.mechanics.tick(n), this.time += n * this.c64CyclesPerDriveCycle;
		}
	}
	get accessTime() {
		return this.instructionStart + this.cpu.accessCycle * this.c64CyclesPerDriveCycle;
	}
	updateAtnInput() {
		this.via1.setCa1(this.bus.linesForDrive(this.time).atnLow);
	}
	serialPins() {
		let e = this.bus.linesForDrive(this.accessTime - Ct), t = 26;
		return e.dataLow && (t |= Mn), e.clkLow && (t |= Pn), e.atnLow && (t |= Ln), t;
	}
	publishSerialOutputs() {
		let e = this.via1.portBOutput, t = 0;
		e & Nn && (t |= 4), e & Fn && (t |= 2), e & In && (t |= 8), this.bus.setDriveOutputs(this.accessTime, t);
	}
	read(e) {
		return e >= jn ? this.rom[e & 16383] : e < kn ? this.ram[e & 2047] : e < An ? this.via1.read(e) : e < 8192 ? this.via2.read(e) : e >> 8;
	}
	write(e, t) {
		e < kn ? this.ram[e & 2047] = t : e < An ? this.via1.write(e, t) : e < 8192 && this.via2.write(e, t);
	}
}, zn = 255, Bn = class {
	potX = zn;
	potY = zn;
	sources = /* @__PURE__ */ new Map();
	pressed = 0;
	set(e, t) {
		t ? this.sources.set(e, t) : this.sources.delete(e), this.pressed = 0;
		for (let e of this.sources.values()) this.pressed |= e;
	}
	get lines() {
		return ~this.pressed & 255;
	}
	releasePots() {
		this.potX = this.potY = zn;
	}
}, P = {
	Delete: 0,
	Return: 1,
	CursorRight: 2,
	F7: 3,
	F1: 4,
	F3: 5,
	F5: 6,
	CursorDown: 7,
	Digit3: 16,
	W: 17,
	A: 18,
	Digit4: 19,
	Z: 20,
	S: 21,
	E: 22,
	LeftShift: 23,
	Digit5: 32,
	R: 33,
	D: 34,
	Digit6: 35,
	C: 36,
	F: 37,
	T: 38,
	X: 39,
	Digit7: 48,
	Y: 49,
	G: 50,
	Digit8: 51,
	B: 52,
	H: 53,
	U: 54,
	V: 55,
	Digit9: 64,
	I: 65,
	J: 66,
	Digit0: 67,
	M: 68,
	K: 69,
	O: 70,
	N: 71,
	Plus: 80,
	P: 81,
	L: 82,
	Minus: 83,
	Period: 84,
	Colon: 85,
	At: 86,
	Comma: 87,
	Pound: 96,
	Asterisk: 97,
	Semicolon: 98,
	Home: 99,
	RightShift: 100,
	Equals: 101,
	UpArrow: 102,
	Slash: 103,
	Digit1: 112,
	LeftArrow: 113,
	Control: 114,
	Digit2: 115,
	Space: 116,
	Commodore: 117,
	Q: 118,
	RunStop: 119
}, Vn = class {
	lines = /* @__PURE__ */ new Uint8Array(8);
	press(e) {
		this.lines[e >> 4] |= 1 << (e & 7);
	}
	release(e) {
		this.lines[e >> 4] &= ~(1 << (e & 7));
	}
	releaseAll() {
		this.lines.fill(0);
	}
	readPortB(e) {
		let t = 255;
		for (let n = 0; n < 8; n++) e & 1 << n || (t &= ~this.lines[n]);
		return t & 255;
	}
	readPortA(e) {
		let t = 255, n = ~e & 255;
		for (let e = 0; e < 8; e++) this.lines[e] & n && (t &= ~(1 << e));
		return t;
	}
}, F = (e, t = "keep") => ({
	keys: Array.isArray(e) ? e : [e],
	shift: t
}), Hn = {
	Enter: F(P.Return),
	NumpadEnter: F(P.Return),
	Backspace: F(P.Delete),
	Insert: F(P.Delete, "add"),
	ArrowRight: F(P.CursorRight, "remove"),
	ArrowLeft: F(P.CursorRight, "add"),
	ArrowDown: F(P.CursorDown, "remove"),
	ArrowUp: F(P.CursorDown, "add"),
	Home: F(P.Home),
	Escape: F(P.RunStop),
	Tab: F(P.Control),
	ShiftLeft: F(P.LeftShift),
	ShiftRight: F(P.RightShift),
	AltLeft: F(P.Commodore),
	AltRight: F(P.Commodore),
	Backquote: F(P.LeftArrow),
	F1: F(P.F1, "remove"),
	F2: F(P.F1, "add"),
	F3: F(P.F3, "remove"),
	F4: F(P.F3, "add"),
	F5: F(P.F5, "remove"),
	F6: F(P.F5, "add"),
	F7: F(P.F7, "remove"),
	F8: F(P.F7, "add")
}, Un = {
	" ": F(P.Space),
	1: F(P.Digit1, "remove"),
	2: F(P.Digit2, "remove"),
	3: F(P.Digit3, "remove"),
	4: F(P.Digit4, "remove"),
	5: F(P.Digit5, "remove"),
	6: F(P.Digit6, "remove"),
	7: F(P.Digit7, "remove"),
	8: F(P.Digit8, "remove"),
	9: F(P.Digit9, "remove"),
	0: F(P.Digit0, "remove"),
	"!": F(P.Digit1, "add"),
	"\"": F(P.Digit2, "add"),
	"#": F(P.Digit3, "add"),
	$: F(P.Digit4, "add"),
	"%": F(P.Digit5, "add"),
	"&": F(P.Digit6, "add"),
	"'": F(P.Digit7, "add"),
	"(": F(P.Digit8, "add"),
	")": F(P.Digit9, "add"),
	"+": F(P.Plus, "remove"),
	"-": F(P.Minus, "remove"),
	"*": F(P.Asterisk, "remove"),
	"/": F(P.Slash, "remove"),
	"=": F(P.Equals, "remove"),
	":": F(P.Colon, "remove"),
	";": F(P.Semicolon, "remove"),
	",": F(P.Comma, "remove"),
	".": F(P.Period, "remove"),
	"@": F(P.At, "remove"),
	"^": F(P.UpArrow, "remove"),
	"\\": F(P.Pound, "remove"),
	"<": F(P.Comma, "add"),
	">": F(P.Period, "add"),
	"?": F(P.Slash, "add"),
	"[": F(P.Colon, "add"),
	"]": F(P.Semicolon, "add")
}, Wn = {
	a: P.A,
	b: P.B,
	c: P.C,
	d: P.D,
	e: P.E,
	f: P.F,
	g: P.G,
	h: P.H,
	i: P.I,
	j: P.J,
	k: P.K,
	l: P.L,
	m: P.M,
	n: P.N,
	o: P.O,
	p: P.P,
	q: P.Q,
	r: P.R,
	s: P.S,
	t: P.T,
	u: P.U,
	v: P.V,
	w: P.W,
	x: P.X,
	y: P.Y,
	z: P.Z
}, Gn = "PageUp";
function Kn(e) {
	return e instanceof HTMLButtonElement || e instanceof HTMLInputElement || e instanceof HTMLSelectElement;
}
function qn(e) {
	let t = Hn[e.code];
	if (t) return t;
	if (e.key.length !== 1) return;
	let n = Wn[e.key.toLowerCase()];
	return n === void 0 ? Un[e.key] : F(n);
}
var Jn = class {
	matrix;
	onRestore;
	interceptor;
	active = /* @__PURE__ */ new Map();
	pressedAt = /* @__PURE__ */ new Map();
	pendingReleases = /* @__PURE__ */ new Map();
	shiftLocked = !1;
	constructor(e, t, n) {
		this.matrix = e, this.onRestore = t, this.interceptor = n;
	}
	target = null;
	onKeyDownBound = (e) => this.onKeyDown(e);
	onKeyUpBound = (e) => this.onKeyUp(e);
	onBlurBound = () => {
		this.releaseAll(), this.interceptor?.releaseAll();
	};
	attach(e) {
		this.target = e, e.addEventListener("keydown", this.onKeyDownBound), e.addEventListener("keyup", this.onKeyUpBound), e.addEventListener("blur", this.onBlurBound);
	}
	detach() {
		this.target && (this.target.removeEventListener("keydown", this.onKeyDownBound), this.target.removeEventListener("keyup", this.onKeyUpBound), this.target.removeEventListener("blur", this.onBlurBound), this.target = null, this.releaseAll(), this.interceptor?.releaseAll());
	}
	onKeyDown(e) {
		if (this.updateShiftLock(e), e.metaKey || e.ctrlKey || Kn(e.target)) return;
		if (this.interceptor?.handle(e, !0)) {
			e.preventDefault();
			return;
		}
		if (e.code === Gn) {
			e.preventDefault(), e.repeat || this.onRestore();
			return;
		}
		let t = qn(e);
		t && (e.preventDefault(), !e.repeat && (this.cancelPendingRelease(e.code), this.pressedAt.set(e.code, performance.now()), !this.active.has(e.code) && (this.active.set(e.code, t), this.rebuild())));
	}
	onKeyUp(e) {
		if (this.updateShiftLock(e), this.interceptor?.handle(e, !1)) {
			e.preventDefault();
			return;
		}
		let t = e.code;
		if (!this.active.has(t)) return;
		e.preventDefault();
		let n = 50 - (performance.now() - (this.pressedAt.get(t) ?? 0));
		n > 0 ? this.pendingReleases.set(t, setTimeout(() => this.release(t), n)) : this.release(t);
	}
	updateShiftLock(e) {
		let t = e.getModifierState("CapsLock");
		t !== this.shiftLocked && (this.shiftLocked = t, this.rebuild());
	}
	release(e) {
		this.pendingReleases.delete(e), this.pressedAt.delete(e), this.active.delete(e) && this.rebuild();
	}
	cancelPendingRelease(e) {
		let t = this.pendingReleases.get(e);
		t !== void 0 && (clearTimeout(t), this.pendingReleases.delete(e));
	}
	releaseAll() {
		this.pendingReleases.forEach((e) => clearTimeout(e)), this.pendingReleases.clear(), this.pressedAt.clear(), this.active.clear(), this.rebuild();
	}
	rebuild() {
		this.matrix.releaseAll();
		let e = "keep";
		for (let t of this.active.values()) {
			for (let e of t.keys) this.matrix.press(e);
			t.shift !== "keep" && (e = t.shift);
		}
		this.shiftLocked && this.matrix.press(P.LeftShift), e === "add" ? this.matrix.press(P.LeftShift) : e === "remove" && (this.matrix.release(P.LeftShift), this.matrix.release(P.RightShift));
	}
}, Yn = 1, Xn = 2, Zn = 4, Qn = 23, I = 255, $n = class {
	roms;
	ram = /* @__PURE__ */ new Uint8Array(65536);
	colorRam = /* @__PURE__ */ new Uint8Array(1024);
	portDirection = 0;
	portData = 0;
	pages = /* @__PURE__ */ new Uint8Array(16);
	ultimax = !1;
	io = null;
	cartridge = null;
	constructor(e) {
		this.roms = e, this.updateBanking();
	}
	get kernalVisible() {
		return this.pages[14] === 2;
	}
	get cartridgeName() {
		return this.cartridge?.name ?? null;
	}
	get basicVisible() {
		return this.pages[10] === 1;
	}
	attachIo(e) {
		this.io = e;
	}
	setCartridge(e) {
		this.cartridge = e, e && (e.onLinesChanged = () => this.updateBanking()), this.updateBanking();
	}
	reset() {
		this.portDirection = 0, this.portData = 0, this.cartridge?.reset(), this.updateBanking();
	}
	vicRead(e, t) {
		if (this.ultimax) {
			if ((t & 12288) == 12288) return this.cartridge.readRomH(4096 | t & 4095);
		} else if (!(e & 1) && (t & 12288) == 4096) return this.roms.chargen[t & 4095];
		return this.ram[e << 14 | t];
	}
	read(e) {
		if (e < 2) return e === 0 ? this.portDirection : this.readPort();
		switch (this.pages[e >> 12]) {
			case 0: return this.ram[e];
			case 1: return this.roms.basic[e & 8191];
			case 2: return this.roms.kernal[e & 8191];
			case 3: return this.roms.chargen[e & 4095];
			case 4: return this.readIo(e);
			case 5: return this.cartridge.readRomL(e & 8191);
			case 6: return this.cartridge.readRomH(e & 8191);
			default: return I;
		}
	}
	write(e, t) {
		if (e < 2) {
			e === 0 ? this.portDirection = t : this.portData = t, this.updateBanking();
			return;
		}
		let n = this.pages[e >> 12];
		n === 4 ? this.writeIo(e, t) : n !== 7 && (!this.ultimax || n !== 5 && n !== 6) && (this.ram[e] = t);
	}
	readPort() {
		return this.portData & this.portDirection | Qn & ~this.portDirection;
	}
	updateBanking() {
		let e = (this.portData | ~this.portDirection) & 7, t = (e & Yn) !== 0, n = (e & Xn) !== 0, r = (e & Zn) !== 0, i = this.cartridge?.exrom ?? !1, a = this.cartridge?.game ?? !1, o = this.pages;
		this.ultimax = a && !i, this.ultimax ? (o.fill(7), o[0] = 0, o[8] = o[9] = 5, o[13] = 4, o[14] = o[15] = 6) : (o.fill(0), i && t && n && (o[8] = o[9] = 5), i && a ? n && (o[10] = o[11] = 6) : t && n && (o[10] = o[11] = 1), (t || n) && (o[13] = r ? 4 : 3), n && (o[14] = o[15] = 2));
	}
	readIo(e) {
		let t = this.io;
		if (!t) return I;
		switch (e >> 8 & 15) {
			case 0:
			case 1:
			case 2:
			case 3: return t.vic.read(e & 63);
			case 4:
			case 5:
			case 6:
			case 7: return t.sid.read(e & 31);
			case 8:
			case 9:
			case 10:
			case 11: return this.colorRam[e & 1023] | 240;
			case 12: return t.cia1.read(e & 15);
			case 13: return t.cia2.read(e & 15);
			case 14: return this.cartridge?.readIo1(e & 255) ?? I;
			default: return this.cartridge?.readIo2(e & 255) ?? I;
		}
	}
	writeIo(e, t) {
		let n = this.io;
		if (n) switch (e >> 8 & 15) {
			case 0:
			case 1:
			case 2:
			case 3:
				n.vic.write(e & 63, t);
				break;
			case 4:
			case 5:
			case 6:
			case 7:
				n.sid.write(e & 31, t);
				break;
			case 8:
			case 9:
			case 10:
			case 11:
				this.colorRam[e & 1023] = t & 15;
				break;
			case 12:
				n.cia1.write(e & 15, t);
				break;
			case 13:
				n.cia2.write(e & 15, t);
				break;
			case 14:
				this.cartridge?.writeIo1(e & 255, t);
				break;
			default: this.cartridge?.writeIo2(e & 255, t);
		}
	}
}, er = 985248, L = 4, tr = 44100, nr = 1 << 17, rr = 7, ir = 0, ar = 1, or = 2, sr = 3, cr = 4, lr = 5, ur = 6, dr = 21, fr = 22, pr = 23, mr = 24, hr = 25, gr = 26, _r = 27, vr = 28, yr = 255, br = 1, R = 2, xr = 4, z = 8, Sr = 16, Cr = 32, wr = 64, Tr = 128, Er = 16, Dr = 32, Or = 64, kr = 128, Ar = 16777215, B = 8388608, jr = 1 << 19, V = 8388600, H = [
	9,
	32,
	63,
	95,
	149,
	220,
	267,
	313,
	392,
	977,
	1954,
	3126,
	3907,
	11720,
	19532,
	31251
], Mr = .35, Nr = .5, Pr = .999;
function Fr(e) {
	return e >= 93 ? 1 : e >= 54 ? 2 : e >= 26 ? 4 : e >= 14 ? 8 : e >= 6 ? 16 : 30;
}
var U = class {
	frequency = 0;
	pulseWidth = 0;
	control = 0;
	attackDecay = 0;
	sustainRelease = 0;
	accumulator = 0;
	msbRose = !1;
	noise = V;
	envelope = 0;
	state = 2;
	rateCounter = 0;
	exponentialCounter = 0;
	reset() {
		this.frequency = this.pulseWidth = this.control = 0, this.attackDecay = this.sustainRelease = 0, this.accumulator = 0, this.msbRose = !1, this.noise = V, this.envelope = 0, this.state = 2, this.rateCounter = this.exponentialCounter = 0;
	}
	writeControl(e) {
		let t = (this.control & br) !== 0, n = (e & br) !== 0;
		!t && n ? this.state = 0 : t && !n && (this.state = 2), e & z && (this.accumulator = 0, this.noise = V), this.control = e;
	}
	clockOscillator(e) {
		if (this.msbRose = !1, this.control & z) return;
		let t = this.accumulator, n = t + this.frequency * e;
		if (this.msbRose = t < B && n >= B, !(t & jr) && n & jr) {
			let e = (this.noise >> 22 ^ this.noise >> 17) & 1;
			this.noise = (this.noise << 1 | e) & 8388607;
		}
		this.accumulator = n & Ar;
	}
	clockEnvelope(e) {
		let t = this.state === 0 ? H[this.attackDecay >> 4] : this.state === 1 ? H[this.attackDecay & 15] : H[this.sustainRelease & 15];
		for (this.rateCounter += e; this.rateCounter >= t;) this.rateCounter -= t, !(this.state !== 0 && ++this.exponentialCounter < Fr(this.envelope)) && (this.exponentialCounter = 0, this.stepEnvelope());
	}
	stepEnvelope() {
		switch (this.state) {
			case 0:
				this.envelope++, this.envelope >= 255 && (this.envelope = 255, this.state = 1);
				break;
			case 1: {
				let e = (this.sustainRelease >> 4) * 17;
				this.envelope > e && this.envelope--;
				break;
			}
			case 2: this.envelope > 0 && this.envelope--;
		}
	}
	waveform(e) {
		let t = this.control;
		if (!(t & 240)) return 0;
		let n = 4095;
		if (t & Sr) {
			let r = this.accumulator & B;
			t & xr && (r ^= e.accumulator & B), n &= (r ? ~this.accumulator : this.accumulator) >> 11 & 4095;
		}
		if (t & Cr && (n &= this.accumulator >> 12), t & wr && (n &= t & z || this.accumulator >> 12 >= this.pulseWidth ? 4095 : 0), t & Tr) {
			let e = this.noise;
			n &= (e >> 22 & 1) << 11 | (e >> 20 & 1) << 10 | (e >> 16 & 1) << 9 | (e >> 13 & 1) << 8 | (e >> 11 & 1) << 7 | (e >> 7 & 1) << 6 | (e >> 4 & 1) << 5 | (e >> 2 & 1) << 4;
		}
		return n;
	}
}, Ir = class {
	potPort;
	now;
	voices = [
		new U(),
		new U(),
		new U()
	];
	registers = /* @__PURE__ */ new Uint8Array(32);
	clock = 0;
	pendingCycles = 0;
	cutoff = 0;
	resonance = 0;
	routing = 0;
	modeVolume = 0;
	filterLow = 0;
	filterBand = 0;
	filterCoefficient = 0;
	filterDamping = 0;
	sampleRate = tr;
	clockHz = er;
	samplePhase = 0;
	sampleSum = 0;
	sampleCount = 0;
	dcInput = 0;
	dcOutput = 0;
	output = new Float32Array(nr);
	outputLength = 0;
	constructor(e = () => null, t = () => this.clock) {
		this.potPort = e, this.now = t, this.updateFilterCoefficients();
	}
	setSampleRate(e) {
		this.sampleRate = e;
	}
	setClockRate(e) {
		this.clockHz = e, this.updateFilterCoefficients();
	}
	reset() {
		this.voices.forEach((e) => e.reset()), this.registers.fill(0), this.cutoff = this.resonance = this.routing = this.modeVolume = 0, this.filterLow = this.filterBand = 0, this.updateFilterCoefficients();
	}
	catchUp(e) {
		let t = e - this.clock;
		if (!(t <= 0)) for (this.clock = e, this.pendingCycles += t; this.pendingCycles >= L;) this.pendingCycles -= L, this.step();
	}
	takeSamples() {
		let e = this.output.slice(0, this.outputLength);
		return this.outputLength = 0, e;
	}
	read(e) {
		switch (e) {
			case hr: return this.potPort()?.potX ?? yr;
			case gr: return this.potPort()?.potY ?? yr;
			case _r: return this.catchUp(this.now()), this.voices[2].waveform(this.voices[1]) >> 4;
			case vr: return this.catchUp(this.now()), this.voices[2].envelope;
			default: return 0;
		}
	}
	write(e, t) {
		if (this.catchUp(this.now()), this.registers[e] = t, e < 21) this.writeVoice(this.voices[Math.floor(e / rr)], e % rr, t);
		else switch (e) {
			case dr:
				this.cutoff = this.cutoff & 2040 | t & 7, this.updateFilterCoefficients();
				break;
			case fr:
				this.cutoff = t << 3 | this.cutoff & 7, this.updateFilterCoefficients();
				break;
			case pr:
				this.resonance = t >> 4, this.routing = t & 7, this.updateFilterCoefficients();
				break;
			case mr: this.modeVolume = t;
		}
	}
	writeVoice(e, t, n) {
		switch (t) {
			case ir:
				e.frequency = e.frequency & 65280 | n;
				break;
			case ar:
				e.frequency = e.frequency & 255 | n << 8;
				break;
			case or:
				e.pulseWidth = e.pulseWidth & 3840 | n;
				break;
			case sr:
				e.pulseWidth = e.pulseWidth & 255 | (n & 15) << 8;
				break;
			case cr:
				e.writeControl(n);
				break;
			case lr:
				e.attackDecay = n;
				break;
			case ur: e.sustainRelease = n;
		}
	}
	step() {
		let [e, t, n] = this.voices;
		e.clockOscillator(L), t.clockOscillator(L), n.clockOscillator(L), e.control & R && n.msbRose && (e.accumulator = 0), t.control & R && e.msbRose && (t.accumulator = 0), n.control & R && t.msbRose && (n.accumulator = 0), e.clockEnvelope(L), t.clockEnvelope(L), n.clockEnvelope(L);
		let r = (e.waveform(n) - 2048) * e.envelope / 522240, i = (t.waveform(e) - 2048) * t.envelope / 522240, a = (n.waveform(t) - 2048) * n.envelope / 522240, o = 0, s = 0;
		this.routing & 1 ? o += r : s += r, this.routing & 2 ? o += i : s += i, this.routing & 4 ? o += a : this.modeVolume & kr || (s += a);
		let c = s + this.runFilter(o), l = (this.modeVolume & 15) / 15;
		this.accumulateSample((c / 3 + Mr) * l);
	}
	updateFilterCoefficients() {
		let e = 30 + this.cutoff / 2047 * 12e3;
		this.filterCoefficient = 2 * Math.sin(Math.PI * e * L / this.clockHz), this.filterDamping = 1.4 - this.resonance / 15;
	}
	runFilter(e) {
		let t = e - this.filterLow - this.filterDamping * this.filterBand;
		this.filterBand += this.filterCoefficient * t, this.filterLow += this.filterCoefficient * this.filterBand;
		let n = 0;
		return this.modeVolume & Er && (n += this.filterLow), this.modeVolume & Dr && (n += this.filterBand), this.modeVolume & Or && (n += t), n;
	}
	accumulateSample(e) {
		if (this.sampleSum += e, this.sampleCount++, this.samplePhase += this.sampleRate * L / this.clockHz, this.samplePhase < 1) return;
		--this.samplePhase;
		let t = this.sampleSum / this.sampleCount;
		this.sampleSum = this.sampleCount = 0, this.dcOutput = t - this.dcInput + Pr * this.dcOutput, this.dcInput = t, this.outputLength === this.output.length && (this.outputLength = 0), this.output[this.outputLength++] = this.dcOutput * Nr;
	}
}, Lr = /* @__PURE__ */ new Set([
	"roms",
	"rom",
	"romL",
	"romH",
	"image",
	"framebuffer",
	"videoModel",
	"pixelColor",
	"isForeground",
	"spriteMask",
	"spriteColor",
	"spriteOwner",
	"output",
	"isTrapAddress",
	"keyboard",
	"port1",
	"port2",
	"media",
	"disk"
]), W = (e) => ArrayBuffer.isView(e) && !(e instanceof DataView);
function G(e, t) {
	if (e == null) return e;
	switch (typeof e) {
		case "number":
		case "string":
		case "boolean": return e;
		case "function": return K;
	}
	return W(e) ? { bytes: e.slice() } : Array.isArray(e) ? { array: e.map((e) => Rr(G(e, t))) } : e instanceof Map ? [...e.values()].some((e) => typeof e == "function") ? K : { map: [...e.entries()].map(([e, n]) => [e, Rr(G(n, t))]) } : e instanceof Set ? { set: [...e].map((e) => Rr(G(e, t))) } : typeof e == "object" ? t.has(e) ? K : { fields: zr(e, t) } : K;
}
var K = Symbol("skip"), Rr = (e) => e === K ? null : e;
function zr(e, t) {
	t.add(e);
	let n = {};
	for (let [r, i] of Object.entries(e)) {
		if (Lr.has(r)) continue;
		let e = G(i, t);
		e !== K && (n[r] = e);
	}
	return n;
}
function Br(e) {
	return { fields: zr(e, /* @__PURE__ */ new Set()) };
}
function q(e) {
	if (typeof e != "object" || !e) return e;
	if ("bytes" in e) return e.bytes.slice();
	if ("array" in e) return e.array.map(q);
	if ("map" in e) return new Map(e.map.map(([e, t]) => [e, q(t)]));
	if ("set" in e) return new Set(e.set.map(q));
	let t = {};
	for (let [n, r] of Object.entries(e.fields)) t[n] = q(r);
	return t;
}
function Vr(e, t, n) {
	let r = e[t];
	typeof r != "function" && (typeof n != "object" || !n ? e[t] = n : "bytes" in n ? W(r) && r.constructor === n.bytes.constructor && r.length === n.bytes.length ? r.set(n.bytes) : e[t] = n.bytes.slice() : "array" in n ? Array.isArray(r) && r.length === n.array.length ? n.array.forEach((e, t) => Vr(r, String(t), e)) : e[t] = q(n) : "fields" in n ? typeof r == "object" && r && !W(r) ? Hr(r, n.fields) : r ?? (e[t] = q(n)) : e[t] = q(n));
}
function Hr(e, t) {
	for (let [n, r] of Object.entries(t)) Vr(e, n, r);
}
function Ur(e, t) {
	if (typeof t != "object" || !t || !("fields" in t)) throw Error("Not a machine state");
	Hr(e, t.fields);
}
var Wr = Uint32Array.from([
	0,
	16777215,
	6829867,
	7382194,
	7290246,
	5803331,
	3483769,
	12109679,
	7294757,
	4405504,
	10119001,
	4473924,
	7105644,
	10146436,
	7102133,
	9803157
], (e) => {
	let t = e >> 16 & 255, n = e >> 8 & 255;
	return (4278190080 | (e & 255) << 16 | n << 8 | t) >>> 0;
}), Gr = Object.freeze({
	name: "pal",
	clockHz: 985248,
	cyclesPerLine: 63,
	linesPerFrame: 312,
	firstVisibleLine: 15,
	visibleLines: 272,
	spriteXWrap: 504,
	pixelAspect: .936
}), Kr = Object.freeze({
	name: "ntsc",
	clockHz: 1022727,
	cyclesPerLine: 65,
	linesPerFrame: 263,
	firstVisibleLine: 41,
	visibleLines: 235,
	spriteXWrap: 512,
	pixelAspect: .75
}), qr = (e) => e === "ntsc" ? Kr : Gr, Jr = 32, J = 40, Yr = 8, Xr = 21, Y = 8, Zr = 1016, Qr = 48, $r = 247, ei = 40, ti = 2, ni = 16383, ri = 14847, ii = 16, X = 17, ai = 18, oi = 19, si = 20, ci = 21, Z = 22, li = 23, Q = 24, ui = 25, di = 26, fi = 27, pi = 28, mi = 29, hi = 30, gi = 31, _i = 32, vi = 33, yi = 37, bi = 38, xi = 39, Si = 46, Ci = 128, wi = 64, Ti = 32, Ei = 16, Di = 8, Oi = 16, ki = 8, Ai = 1, ji = 2, Mi = 4, Ni = 0, Pi = class {
	memory;
	framebuffer = new Uint32Array(384 * Gr.visibleLines);
	frameCount = 0;
	onFrameComplete = null;
	videoModel = Gr;
	registers = /* @__PURE__ */ new Uint8Array(64);
	raster = 0;
	lineCycle = 0;
	rasterCompare = 0;
	irqFlags = 0;
	irqMask = 0;
	stalledCycles = 0;
	badlinesEnabled = !1;
	isBadline = !1;
	displayState = !1;
	vcBase = 0;
	rowCounter = 0;
	verticalBorder = !0;
	lineCodes = new Uint8Array(J);
	lineColors = new Uint8Array(J);
	spriteDma = new Uint8Array(Y);
	spriteLine = new Uint8Array(Y);
	spriteSpriteCollision = 0;
	spriteDataCollision = 0;
	pixelColor = /* @__PURE__ */ new Uint8Array(384);
	isForeground = /* @__PURE__ */ new Uint8Array(384);
	spriteMask = /* @__PURE__ */ new Uint8Array(384);
	spriteColor = /* @__PURE__ */ new Uint8Array(384);
	spriteOwner = /* @__PURE__ */ new Uint8Array(384);
	constructor(e) {
		this.memory = e;
	}
	get model() {
		return this.videoModel;
	}
	setModel(e) {
		this.videoModel = e, this.framebuffer = new Uint32Array(384 * e.visibleLines), this.reset();
	}
	reset() {
		this.registers.fill(0), this.raster = 0, this.lineCycle = 0, this.rasterCompare = 0, this.irqFlags = 0, this.irqMask = 0, this.stalledCycles = 0, this.badlinesEnabled = !1, this.isBadline = !1, this.displayState = !1, this.vcBase = 0, this.rowCounter = 0, this.verticalBorder = !0, this.spriteDma.fill(0), this.spriteLine.fill(0), this.spriteSpriteCollision = 0, this.spriteDataCollision = 0;
	}
	get irq() {
		return (this.irqFlags & this.irqMask) !== 0;
	}
	get rasterLine() {
		return this.raster;
	}
	tick(e) {
		this.lineCycle += e;
		let t = this.videoModel.cyclesPerLine;
		for (; this.lineCycle >= t;) this.lineCycle -= t, this.finishLine();
	}
	takeStalledCycles() {
		let e = this.stalledCycles;
		return this.stalledCycles = 0, e;
	}
	read(e) {
		switch (e) {
			case X: return this.registers[X] & 127 | (this.raster & 256) >> 1;
			case ai: return this.raster & 255;
			case oi:
			case si: return 0;
			case Z: return this.registers[Z] | 192;
			case Q: return this.registers[Q] | 1;
			case ui: return this.irqFlags | 112 | (this.irq ? 128 : 0);
			case di: return this.irqMask | 240;
			case hi: {
				let e = this.spriteSpriteCollision;
				return this.spriteSpriteCollision = 0, e;
			}
			case gi: {
				let e = this.spriteDataCollision;
				return this.spriteDataCollision = 0, e;
			}
			default: return e >= _i && e <= Si ? this.registers[e] | 240 : e > Si ? 255 : this.registers[e];
		}
	}
	write(e, t) {
		switch (e) {
			case X:
				this.registers[e] = t, this.setRasterCompare(this.rasterCompare & 255 | (t & Ci) << 1);
				break;
			case ai:
				this.setRasterCompare(this.rasterCompare & 256 | t);
				break;
			case ui:
				this.irqFlags &= ~t & 15;
				break;
			case di:
				this.irqMask = t & 15;
				break;
			case hi:
			case gi: break;
			default: e <= Si && (this.registers[e] = t);
		}
	}
	setRasterCompare(e) {
		let t = e !== this.rasterCompare;
		this.rasterCompare = e, t && e === this.raster && (this.irqFlags |= Ai);
	}
	finishLine() {
		let e = this.raster;
		this.renderLine(e), this.advanceSprites(e), this.advanceRowCounters(), this.raster++, this.raster === this.videoModel.linesPerFrame && (this.raster = 0, this.frameCount++), this.raster === this.rasterCompare && (this.irqFlags |= Ai), this.beginLine(this.raster);
	}
	beginLine(e) {
		let t = this.registers[X];
		e === 0 && (this.vcBase = 0), e === Qr && (this.badlinesEnabled = (t & Ei) !== 0);
		let n = (t & Di) !== 0;
		e === (n ? 251 : 247) ? this.verticalBorder = !0 : e === (n ? 51 : 55) && t & Ei && (this.verticalBorder = !1), this.isBadline = this.badlinesEnabled && e >= Qr && e <= $r && (e & 7) == (t & 7), this.isBadline && (this.displayState = !0, this.rowCounter = 0, this.fetchCharacterPointers(), this.stalledCycles += ei);
		for (let e = 0; e < Y; e++) this.spriteDma[e] && (this.stalledCycles += ti);
	}
	advanceRowCounters() {
		let e = this.displayState ? this.vcBase + J : this.vcBase;
		this.rowCounter === 7 && (this.vcBase = e & 1023, this.displayState = !1), this.isBadline && (this.displayState = !0), this.displayState && (this.rowCounter = this.rowCounter + 1 & 7);
	}
	fetchCharacterPointers() {
		let e = (this.registers[Q] >> 4 & 15) << 10;
		for (let t = 0; t < J; t++) {
			let n = this.vcBase + t & 1023;
			this.lineCodes[t] = this.memory.read(e | n), this.lineColors[t] = this.memory.colorRam[n] & 15;
		}
	}
	advanceSprites(e) {
		let t = this.registers;
		for (let n = 0; n < Y; n++) {
			let r = 1 << n;
			if (this.spriteDma[n]) {
				this.spriteLine[n]++;
				let e = t[li] & r ? 42 : Xr;
				this.spriteLine[n] >= e && (this.spriteDma[n] = 0);
			}
			!this.spriteDma[n] && t[ci] & r && t[n * 2 + 1] === (e & 255) && (this.spriteDma[n] = 1, this.spriteLine[n] = 0);
		}
	}
	renderLine(e) {
		let { firstVisibleLine: t, linesPerFrame: n, visibleLines: r } = this.videoModel, i = (e - t + n) % n;
		if (i >= r) return;
		let a = this.registers;
		this.pixelColor.fill(a[vi] & 15), this.isForeground.fill(0), this.verticalBorder || this.renderGraphics(), this.renderSprites();
		let o = a[_i] & 15;
		if (this.verticalBorder) this.pixelColor.fill(o);
		else {
			let e = (a[Z] & ki) !== 0, t = e ? Jr : 39, n = e ? 352 : 343;
			this.pixelColor.fill(o, 0, t), this.pixelColor.fill(o, n);
		}
		let s = this.framebuffer, c = i * 384, l = this.pixelColor;
		for (let e = 0; e < 384; e++) s[c + e] = Wr[l[e]];
		i === r - 1 && this.onFrameComplete?.(s);
	}
	renderGraphics() {
		let e = this.registers, t = e[X], n = e[Z], r = (t & wi) !== 0, i = (t & Ti) !== 0, a = (n & Oi) !== 0, o = r && (i || a), s = e[Q], c = (s >> 1 & 7) << 11, l = (s & 8) << 10, u = [
			e[vi] & 15,
			e[34] & 15,
			e[35] & 15,
			e[36] & 15
		], d = this.displayState, f = this.rowCounter, p = this.pixelColor, m = this.isForeground, h = Jr + (n & 7);
		for (let e = 0; e < J; e++, h += 8) {
			let t = d ? this.lineCodes[e] : 0, n = d ? this.lineColors[e] : 0, s;
			s = d ? i ? l | (this.vcBase + e & 1023) << 3 | f : c | (r ? t & 63 : t) << 3 | f : r ? ri : ni;
			let g = this.memory.read(s & 16383);
			if (a && (i || n & 8)) {
				let e = i ? [
					u[0],
					t >> 4,
					t & 15,
					n
				] : [
					u[0],
					u[1],
					u[2],
					n & 7
				];
				for (let t = 6; t >= 0; t -= 2) {
					let n = g >> t & 3, r = o ? Ni : e[n];
					for (let e = 0; e < 2; e++) {
						let i = h + (6 - t) + e;
						i >= 352 || (p[i] = r, m[i] = +(n >= 2));
					}
				}
				continue;
			}
			let _, v;
			i ? (_ = t >> 4, v = t & 15) : r ? (_ = n, v = u[t >> 6]) : (_ = a ? n & 7 : n, v = u[0]), o && (_ = v = Ni);
			for (let e = 0; e < 8; e++) {
				let t = h + e;
				if (t >= 352) break;
				let n = g << e & 128;
				p[t] = n ? _ : v, m[t] = +!!n;
			}
		}
	}
	renderSprites() {
		let e = this.registers, t = e[ci], n = !1;
		for (let e = 0; e < Y; e++) this.spriteDma[e] && t & 1 << e && (n = !0);
		if (!n) return;
		let r = this.spriteMask, i = this.spriteOwner, a = this.spriteColor;
		r.fill(0);
		let o = 0, s = 0, c = (e[Q] >> 4 & 15) << 10, l = e[yi] & 15, u = e[bi] & 15;
		for (let n = 7; n >= 0; n--) {
			let d = 1 << n;
			if (!this.spriteDma[n] || !(t & d)) continue;
			let f = (e[li] & d) === 0 ? this.spriteLine[n] : this.spriteLine[n] >> 1, p = (this.memory.read(c | Zr | n) << 6) + f * 3, m = this.memory.read(p & 16383) << 16 | this.memory.read(p + 1 & 16383) << 8 | this.memory.read(p + 2 & 16383);
			if (m === 0) continue;
			let h = e[n * 2] | (e[ii] & d ? 256 : 0);
			h >= this.videoModel.spriteXWrap && (h -= this.videoModel.spriteXWrap);
			let g = h + Yr, _ = e[mi] & d ? 2 : 1, v = (e[pi] & d) !== 0, y = e[xi + n] & 15;
			for (let e = 0; e < 24; e++) {
				let t;
				if (v) {
					let n = m >> 22 - (e & -2) & 3;
					if (n === 0) continue;
					t = n === 1 ? l : n === 2 ? y : u;
				} else {
					if (!(m >> 23 - e & 1)) continue;
					t = y;
				}
				for (let c = 0; c < _; c++) {
					let l = g + e * _ + c;
					l < 0 || l >= 384 || (r[l] && (o |= r[l] | d), this.isForeground[l] && (s |= d), r[l] |= d, i[l] = n, a[l] = t);
				}
			}
		}
		let d = e[fi];
		for (let e = 0; e < 384; e++) r[e] && (d & 1 << i[e] && this.isForeground[e] || (this.pixelColor[e] = a[e]));
		o && (this.spriteSpriteCollision === 0 && (this.irqFlags |= Mi), this.spriteSpriteCollision |= o), s && (this.spriteDataCollision === 0 && (this.irqFlags |= ji), this.spriteDataCollision |= s);
	}
}, Fi = 8, Ii = 16, Li = 32, Ri = 64, zi = 128, Bi = 1, Vi = 2, Hi = 1, Ui = class {
	bus;
	cpu;
	vic;
	cia1;
	cia2;
	sid;
	keyboard = new Vn();
	drive = new ht();
	drive1541;
	iecBus = new Tt();
	port1 = new Bn();
	port2 = new Bn();
	clock = 0;
	iecTraps;
	disk = null;
	gcrDisk = null;
	mode = "fast";
	nmiLevel = !1;
	executing = !1;
	constructor(e, t) {
		this.bus = new $n(e), this.cia1 = new pe({
			readPortA: () => this.keyboard.readPortA(this.cia1.portBOutput & this.port1.lines) & this.port2.lines,
			readPortB: () => this.keyboard.readPortB(this.cia1.portAOutput & this.port2.lines) & this.port1.lines
		}), this.cia2 = new pe({
			readPortA: () => this.readSerialLines(),
			onOutputChange: () => this.publishSerialOutputs()
		}), this.vic = new Pi({
			read: (e) => this.bus.vicRead(this.vicBank, e),
			colorRam: this.bus.colorRam
		}), this.sid = new Ir(() => this.selectedPotPort(), () => this.accessTime), this.bus.attachIo({
			vic: this.vic,
			sid: this.sid,
			cia1: this.cia1,
			cia2: this.cia2
		}), this.cpu = new Oe(this.bus), this.iecTraps = new tt(this.cpu, this.bus, this.drive, e.kernal), this.drive1541 = t ? new Rn(t, this.iecBus) : null, this.setDriveMode(this.drive1541 ? "accurate" : "fast"), this.reset();
	}
	get model() {
		return this.vic.model;
	}
	setModel(e) {
		this.vic.setModel(e), this.sid.setClockRate(e.clockHz), this.drive1541?.setC64ClockRate(e.clockHz), this.reset();
	}
	get driveMode() {
		return this.mode;
	}
	setDriveMode(e) {
		if (e === "accurate" && !this.drive1541) throw Error("Accurate drive mode needs the 1541 DOS ROM");
		e === "fast" && this.syncDisk(), this.mode = e, this.iecBus.driveConnected = e === "accurate", this.drive1541 && (this.drive1541.time = this.clock);
	}
	get driveBusy() {
		return this.mode === "accurate" && (this.drive1541?.motorOn ?? !1);
	}
	get driveLed() {
		return this.mode === "accurate" && (this.drive1541?.ledOn ?? !1);
	}
	insertCartridge(e) {
		this.bus.setCartridge(e), this.reset();
	}
	insertDisk(e, t = {}) {
		let n = e ? Ke(e) : null;
		this.disk = n, this.drive.insert(n), this.gcrDisk = n ? Vt.fromD64(n) : null, this.gcrDisk && (this.gcrDisk.writeProtected = !t.writable), this.drive1541?.insert(this.gcrDisk);
	}
	get diskImage() {
		return this.syncDisk(), this.disk;
	}
	saveState() {
		return this.syncDisk(), {
			version: Hi,
			chips: Br(this),
			disk: this.disk ? {
				bytes: this.disk.bytes,
				writable: !(this.gcrDisk?.writeProtected ?? !0)
			} : null,
			cartridgeName: this.bus.cartridgeName,
			hasDrive: this.drive1541 !== null,
			model: this.model.name
		};
	}
	loadState(e) {
		if (e.version !== Hi) throw Error("This save state was made by a different version.");
		if (e.cartridgeName !== this.bus.cartridgeName) throw Error(e.cartridgeName ? `This save state needs the cartridge "${e.cartridgeName}" plugged in.` : "Remove the cartridge to load this save state.");
		if (e.hasDrive && !this.drive1541) throw Error("This save state needs the 1541 drive ROM.");
		let t = qr(e.model ?? "pal");
		t !== this.model && this.setModel(t), this.insertDisk(e.disk ? new C(e.disk.bytes.slice()) : null, { writable: e.disk?.writable }), Ur(this, e.chips);
	}
	syncDisk() {
		return !this.disk || !this.gcrDisk?.modified ? !1 : (this.gcrDisk.writeChangesTo(this.disk), !0);
	}
	get vicBank() {
		return ~this.cia2.portAOutput & 3;
	}
	selectedPotPort() {
		switch (this.cia1.portAOutput >> 6) {
			case 1: return this.port1;
			case 2: return this.port2;
			default: return null;
		}
	}
	get accessTime() {
		return this.executing ? this.clock + this.cpu.accessCycle : this.clock;
	}
	readSerialLines() {
		let e = this.accessTime;
		this.mode === "accurate" && this.drive1541?.runUntil(e + Vi);
		let t = this.iecBus.linesForC64(e - Ct);
		return 255 & ~((t.clkLow ? Ri : 0) | (t.dataLow ? zi : 0));
	}
	publishSerialOutputs() {
		let e = this.cia2.portAOutput, t = 0;
		e & Fi && (t |= 1), e & Ii && (t |= 2), e & Li && (t |= 4), this.iecBus.setC64Pulls(this.accessTime, t);
	}
	reset() {
		this.bus.reset(), this.vic.reset(), this.cia1.reset(), this.cia2.reset(), this.sid.reset(), this.keyboard.releaseAll(), this.drive.reset(), this.drive1541?.reset(), this.nmiLevel = !1, this.cpu.reset();
	}
	pressRestore() {
		this.cpu.triggerNmi();
	}
	step() {
		let e = this.cpu.pc;
		this.executing = !0;
		let t = this.mode === "fast" && this.iecTraps.shouldTrap(e) ? this.iecTraps.run(e) : this.cpu.step();
		this.executing = !1, this.advanceChips(t);
		for (let e = this.vic.takeStalledCycles(); e > 0; e = this.vic.takeStalledCycles()) this.advanceChips(e), t += e;
		this.clock += t, this.mode === "accurate" && this.drive1541?.runUntil(this.clock + Bi), this.cpu.irqLine = this.vic.irq || this.cia1.interrupt;
		let n = this.cia2.interrupt;
		return n && !this.nmiLevel && this.cpu.triggerNmi(), this.nmiLevel = n, t;
	}
	advanceChips(e) {
		this.vic.tick(e), this.cia1.tick(e), this.cia2.tick(e);
	}
	takeAudioSamples() {
		return this.sid.catchUp(this.clock), this.sid.takeSamples();
	}
	runCycles(e) {
		let t = 0;
		for (; t < e;) t += this.step();
		return t;
	}
	runFrame() {
		let e = this.vic.frameCount;
		for (; this.vic.frameCount === e;) this.step();
	}
}, Wi = 64, Gi = 32, Ki = 40, qi = 34, Ji = 36, Yi = 1, Xi = 130;
function Zi(e) {
	return e.length >= Wi && String.fromCharCode(...e.subarray(0, 3)) === "C64";
}
function Qi(e) {
	let t = e.length;
	for (; t > 0 && (e[t - 1] === 32 || e[t - 1] === 160 || e[t - 1] === 0);) t--;
	return e.slice(0, t);
}
function $i(e) {
	if (!Zi(e)) throw Error("Not a .t64 tape image");
	let t = new DataView(e.buffer, e.byteOffset, e.byteLength), n = Math.max(t.getUint16(qi, !0), t.getUint16(Ji, !0), 1), r = [];
	for (let i = 0; i < n; i++) {
		let n = Wi + i * Gi;
		if (n + Gi > e.length) break;
		e[n] === Yi && r.push({
			start: t.getUint16(n + 2, !0),
			end: t.getUint16(n + 4, !0),
			offset: t.getUint32(n + 8, !0),
			name: Qi(e.subarray(n + 16, n + 32))
		});
	}
	if (r.length === 0) throw Error("The tape image contains no programs");
	let i = [...r].sort((e, t) => e.offset - t.offset), a = r.map((t) => {
		let n = i.find((e) => e.offset > t.offset), r = (n ? n.offset : e.length) - t.offset, a = t.end - t.start, o = a > 0 && a <= r ? a : r, s = new Uint8Array(o + 2);
		return s[0] = t.start & 255, s[1] = t.start >> 8, s.set(e.subarray(t.offset, t.offset + o), 2), {
			name: t.name.length ? t.name : "PROGRAM",
			data: s,
			type: Xi
		};
	}), o = Qi(e.subarray(Ki, 64)).subarray(0, 16);
	return new C(qe(o.length ? o : "TAPE", "TP 2A", a));
}
//#endregion
//#region src/render/screen.ts
var ea = class {
	canvas;
	context;
	image;
	pixels;
	hasNewFrame = !1;
	constructor(e, t) {
		this.canvas = e;
		let n = e.getContext("2d");
		if (!n) throw Error("Canvas 2D context is not available");
		this.context = n, [this.image, this.pixels] = this.createImage(t);
	}
	capture(e) {
		e.length !== this.pixels.length && ([this.image, this.pixels] = this.createImage(e.length / 384)), this.pixels.set(e), this.hasNewFrame = !0;
	}
	present() {
		this.hasNewFrame &&= (this.context.putImageData(this.image, 0, 0), !1);
	}
	createImage(e) {
		this.canvas.width = 384, this.canvas.height = e;
		let t = this.context.createImageData(384, e);
		return [t, new Uint32Array(t.data.buffer)];
	}
}, ta = 100, na = 16, ra = 2e4, ia = 631, aa = 198, oa = 10, sa = /* @__PURE__ */ new Set([
	"KeyW",
	"KeyA",
	"KeyS",
	"KeyD",
	"KeyF",
	"ArrowUp",
	"ArrowDown",
	"ArrowLeft",
	"ArrowRight",
	"ShiftRight"
]), $ = null, ca = 0;
function la() {
	if (ca++, !$) return;
	let e = $;
	$ = null;
	try {
		e.destroy();
	} catch {}
}
function ua(e) {
	let t = "", n = 32768;
	for (let r = 0; r < e.length; r += n) t += String.fromCharCode.apply(null, e.subarray(r, r + n));
	return btoa(t);
}
function da(e) {
	let t = atob(e), n = new Uint8Array(t.length);
	for (let e = 0; e < t.length; e++) n[e] = t.charCodeAt(e);
	return n;
}
var fa = {
	Uint8Array,
	Int8Array,
	Uint8ClampedArray,
	Int16Array,
	Uint16Array,
	Int32Array,
	Uint32Array,
	Float32Array,
	Float64Array
};
function pa(e) {
	return JSON.stringify(e, (e, t) => {
		if (ArrayBuffer.isView(t) && !(t instanceof DataView)) {
			let e = t, n = new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
			return {
				$t: t.constructor.name,
				$b: ua(n)
			};
		}
		return t;
	});
}
function ma(e) {
	return JSON.parse(e, (e, t) => {
		if (t && typeof t == "object" && "$t" in t && "$b" in t) {
			let e = t, n = fa[e.$t];
			return n ? new n(da(e.$b).buffer) : t;
		}
		return t;
	});
}
var ha = class {
	c64;
	text;
	pos = 0;
	done = !1;
	frames = 0;
	constructor(e, t) {
		this.c64 = e, this.text = t;
	}
	get finished() {
		return this.done;
	}
	get age() {
		return this.frames;
	}
	cancel() {
		this.done = !0;
	}
	tick() {
		if (this.done) return;
		this.frames++;
		let e = this.c64.bus.ram, t = e[aa];
		for (; this.pos < this.text.length && t < oa;) e[ia + t++] = this.text.charCodeAt(this.pos++) & 255;
		e[aa] = t, this.pos >= this.text.length && t === 0 && (this.done = !0);
	}
};
function ga(e) {
	let t = e.bus.ram, n = t[2049] | t[2050] << 8;
	if (t[2053] === 158) {
		let e = "";
		for (let r = 2054; r < n && r < 2072; r++) {
			let n = t[r];
			if (n >= 48 && n <= 57) e += String.fromCharCode(n);
			else if (e) break;
		}
		if (e) return "SYS " + e;
	}
	return "";
}
function _a(e, t) {
	return /\.d64$/i.test(t) || C.isD64Size(e.length);
}
var va = class {
	c64;
	screen;
	audio;
	keyboard;
	spiel;
	onStatus;
	synthEvents = /* @__PURE__ */ new WeakSet();
	phase = "boot";
	bootFrames = 0;
	sawBusy = !1;
	loadFrames = 0;
	bootDone = !1;
	ready = !1;
	gestartetGemeldet = !1;
	typer = null;
	paused;
	ton;
	running = !0;
	raf = 0;
	lastTime = performance.now();
	cycleDebt = 0;
	warping = !1;
	driveWasBusy = !1;
	onCapture = (e) => this.handleCapture(e);
	interceptor = {
		handle: (e) => !this.synthEvents.has(e) && sa.has(e.code),
		releaseAll: () => {}
	};
	bootWaiters = [];
	constructor(e, t) {
		this.spiel = e.spiel, this.onStatus = e.onStatus || (() => {}), this.ton = !!e.ton, this.audio = t, this.paused = !!e.pausiert;
		let n = e.roms;
		this.c64 = new Ui({
			basic: n.basic,
			kernal: n.kernal,
			chargen: n.chargen
		}, n.drive || void 0), this.audio && (this.c64.sid.setSampleRate(this.audio.sampleRate), this.audio.setEnabled(this.ton), this.audio.running || this.audio.resumeOnGesture(window, () => {})), this.screen = new ea(e.canvas, this.c64.model.visibleLines), this.c64.vic.onFrameComplete = (e) => this.screen.capture(e);
		let r = e.spiel.bytes, i = e.spiel.name || "", a = null;
		if (/\.t64$/i.test(i)) try {
			a = $i(r);
		} catch {
			a = null;
		}
		a ? this.c64.insertDisk(a, { writable: !1 }) : _a(r, i) ? this.c64.insertDisk(new C(r), { writable: !1 }) : this.loadPrg(r), window.addEventListener("keydown", this.onCapture, !0), window.addEventListener("keyup", this.onCapture, !0), this.keyboard = new Jn(this.c64.keyboard, () => this.c64.pressRestore(), this.interceptor), this.keyboard.attach(window), this.onStatus("C64 startet …");
	}
	get diskInserted() {
		return this.c64.diskImage !== null;
	}
	prgCommand = null;
	loadPrg(e) {
		let t = this.c64, n = e[0] | e[1] << 8, r = e.subarray(2);
		if (t.bus.ram.set(r, n), n === 2049) {
			let e = n + r.length, i = (e, n, r) => {
				t.bus.ram[e] = r & 255, t.bus.ram[n] = r >> 8 & 255;
			};
			i(43, 44, 2049), i(45, 46, e), i(47, 48, e), i(49, 50, e);
			let a = ga(t), o = (this.spiel.start || "").trim();
			a ||= /^SYS\b/i.test(o) ? o : "RUN", this.prgCommand = a;
		} else this.prgCommand = "SYS " + n;
	}
	start() {
		this.paused ? this.runPausedUntilLaunched() : (this.lastTime = performance.now(), this.raf = requestAnimationFrame((e) => this.frame(e)));
	}
 onlineTaste(key) {
  // Am gleichen Bildwechsel freigeben, ohne zeitabhängigen Tastatur-Timer.
  this.keyboard.releaseAll();
  if (!key) return;
  const code = key === " " ? "Space" : key === "Enter" ? "Enter" : "Digit" + key;
  this.keyboard.onKeyDown(new KeyboardEvent("keydown", {key, code}));
 }
 onlineBildpaar() {
  if (!this.running || !this.paused) return;
  this.c64.runFrame();
  this.c64.runFrame();
  this.screen.present();
  const samples = this.c64.takeAudioSamples();
  this.audio?.play(samples);
 }
 runPausedUntilLaunched() {
		for (let e = 0; e < 15e3 && this.running && (this.c64.runFrame(), this.tick(), this.phase !== "running" && this.phase !== "failed"); e++);
		if (this.phase === "running") for (let e = 0; e < 30; e++) this.c64.runFrame();
		this.screen.present();
	}
	waitForBoot() {
		return this.bootDone ? Promise.resolve(this.ready) : new Promise((e) => this.bootWaiters.push(e));
	}
	info() {
		return { ready: this.ready };
	}
	setPort(e, t) {
		let n = Number(t) & 31;
		Number(e) === 2 ? this.c64.port2.set("tgc", n) : Number(e) === 1 && this.c64.port1.set("tgc", n);
	}
	setTon(e) {
		this.ton = !!e, this.audio?.setEnabled(this.ton), this.ton || this.audio?.flush();
	}
	pause() {
		this.paused = !0, this.cycleDebt = 0, this.audio?.flush();
	}
	resume() {
		this.paused && (this.paused = !1, this.lastTime = performance.now(), this.cycleDebt = 0);
	}
	serialize() {
		try {
			return pa(this.c64.saveState());
		} catch {
			return null;
		}
	}
	deserialize(e) {
		try {
			let t = ma(e);
			return !t || typeof t != "object" ? !1 : (this.c64.loadState(t), this.phase = "running", this.typer?.cancel(), this.typer = null, this.audio?.flush(), this.lastTime = performance.now(), this.cycleDebt = 0, !0);
		} catch {
			return !1;
		}
	}
	destroy() {
		this.running = !1, this.raf && cancelAnimationFrame(this.raf), this.raf = 0, this.c64.vic.onFrameComplete = null, this.typer?.cancel(), window.removeEventListener("keydown", this.onCapture, !0), window.removeEventListener("keyup", this.onCapture, !0), this.keyboard.detach(), this.c64.port1.set("tgc", 0), this.c64.port2.set("tgc", 0), this.c64.keyboard.releaseAll(), this.audio?.close();
		for (let e of this.bootWaiters.splice(0)) e(!1);
	}
	handleCapture(e) {
		if (this.synthEvents.has(e)) return;
		let t = e.code || "";
		if (t.startsWith("VK-")) {
			if (e.preventDefault(), e.stopImmediatePropagation(), window.inhibitKeyboard) return;
			let t = new KeyboardEvent(e.type, {
				key: e.key,
				code: ya(e.key),
				bubbles: !1,
				cancelable: !0
			});
			this.synthEvents.add(t), window.dispatchEvent(t);
		} else if (window.inhibitKeyboard) {
			if (sa.has(t)) return;
			let n = e.target, r = n && n.tagName ? n.tagName.toUpperCase() : "";
			if (r === "INPUT" || r === "SELECT" || r === "TEXTAREA" || r === "BUTTON") return;
			e.preventDefault(), e.stopImmediatePropagation();
		}
	}
	tick() {
		let e = this.c64;
		switch (!this.gestartetGemeldet && this.phase !== "boot" && this.phase !== "failed" && (this.gestartetGemeldet = !0, this.onStatus(this.diskInserted ? "Spiel wird geladen …" : "Spiel startet …")), this.phase) {
			case "boot":
				if (this.bootFrames++, u(e)) {
					this.bootDone = !0, this.ready = !0;
					for (let e of this.bootWaiters.splice(0)) e(!0);
					this.diskInserted ? (this.onStatus("Spiel wird geladen …"), this.setPhase("typingLoad"), this.typeCommand("LOAD\"*\",8,1\r")) : (this.onStatus("Spiel startet …"), this.startWithCommand(this.prgCommand || "RUN"));
				} else if (this.bootFrames > 1e3) {
					this.bootDone = !0, this.ready = !1;
					for (let e of this.bootWaiters.splice(0)) e(!1);
					this.onStatus("C64 läuft (Bootanzeige nicht erkannt)"), this.setPhase("failed");
				}
				return;
			case "typingLoad":
				this.typer?.tick(), this.typer?.finished && (this.typer = null, this.sawBusy = !1, this.loadFrames = 0, this.setPhase("loading"));
				return;
			case "loading": {
				this.loadFrames++;
				let t = e.driveBusy;
				t && (this.sawBusy = !0), (this.sawBusy ? !t && u(e) : !e.drive1541 && this.loadFrames > 30 && u(e)) && this.startLoadedProgram();
				return;
			}
			case "typingRun":
				this.typer?.tick(), this.typer?.finished && (this.typer = null, this.setPhase("startingRun"));
				return;
			case "startingRun":
				this.setPhase("running"), this.onStatus("C64 läuft");
				return;
			default: return;
		}
	}
	startLoadedProgram() {
		let e = (this.spiel.start || "").trim(), t = "";
		/^SYS\b/i.test(e) ? t = e : (t = ga(this.c64), t ||= !e || /^RUN\b/i.test(e) ? "RUN" : e), this.startWithCommand(t);
	}
	startWithCommand(e) {
		this.setPhase("typingRun"), this.typeCommand(e + "\r");
	}
	typeCommand(e) {
		this.typer?.cancel(), this.typer = new ha(this.c64, e);
	}
	setPhase(e) {
		this.phase = e;
	}
	frame(e) {
		if (!this.running) return;
		this.raf = requestAnimationFrame((e) => this.frame(e));
		let t = !1;
		if (this.paused) this.lastTime = e, this.cycleDebt = 0;
		else {
			this.tick();
			let n = Math.min(e - this.lastTime, ta);
			if (this.lastTime = e, t = this.c64.driveBusy && this.phase !== "boot" && this.phase !== "failed", t) {
				let e = performance.now() + na, t = 0;
				for (; performance.now() < e && this.c64.driveBusy && (this.c64.runCycles(ra), ++t % 10 == 0 && this.tick(), this.phase !== "failed" && this.phase !== "boot"););
				this.cycleDebt = 0;
			} else this.cycleDebt += n * this.c64.model.clockHz / 1e3, this.cycleDebt -= this.c64.runCycles(this.cycleDebt);
			this.tick();
			let r = this.c64.driveBusy;
			if (this.phase === "running" && r !== this.driveWasBusy && this.onStatus(r ? "Spiel lädt nach …" : "C64 läuft"), this.driveWasBusy = r, t !== this.warping && (this.warping = t, this.audio?.flush()), !t) {
				let e = this.c64.takeAudioSamples();
				this.audio?.play(e);
			}
		}
		this.screen.present();
	}
};
function ya(e) {
	switch (e) {
		case "Enter": return "Enter";
		case "Escape": return "Escape";
		case "Backspace": return "Backspace";
		case "Home": return "Home";
		case "Tab": return "Tab";
		case "ArrowLeft": return "ArrowLeft";
		case "ArrowRight": return "ArrowRight";
		case "ArrowUp": return "ArrowUp";
		case "ArrowDown": return "ArrowDown";
		case "F1": return "F1";
		case "F3": return "F3";
		case "F5": return "F5";
		case "F7": return "F7";
		default: return "SynthKey";
	}
}
async function ba(e) {
	la();
	let n = ca, r = null;
	try {
		r = await t.create();
	} catch {
		r = null;
	}
	if (n !== ca) throw r?.close(), Error("Start abgebrochen");
	let i = new va(e, r);
	return $ = i, i.start(), e.pausiert || await i.waitForBoot(), i;
}
//#endregion
export { la as beendeC64, ba as starteC64 };
