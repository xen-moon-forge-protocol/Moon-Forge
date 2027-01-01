#!/usr/bin/env node
/**
 * Moon Forge — prerender + discoverability generator (runs after `vite build`).
 *
 *   node scripts/prerender.mjs                 writes dist/<route>/index.html for every route in src/facts.ts (static HTML
 *                                              inside #root for readers without JavaScript; React's createRoot replaces it),
 *                                              dist/404.html, dist/llms.txt, dist/llms-full.txt, dist/sitemap.xml, and
 *                                              dist/counter.json (the public counter, from public/epochs; src/lib/counter.ts)
 *   node scripts/prerender.mjs --write-public  regenerates public/llms.txt, public/llms-full.txt, public/sitemap.xml from facts
 *   node scripts/prerender.mjs --check         regenerates them in memory and fails if the public/ copies differ (drift check)
 *
 * Everything is derived from src/facts.ts (bundled with esbuild, which Vite already ships). Wallet pages are never rendered
 * with renderToString: they get a short static summary only. No external fonts, scripts or beacons are added.
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// --dist <dir>: the Arweave mirror build (vite build --mode mirror) writes dist-mirror/; its links are made relative
// afterwards by scripts/mirror/build-mirror.mjs
const distArg = process.argv.indexOf('--dist');
const DIST = path.join(ROOT, distArg > 0 ? process.argv[distArg + 1] : 'dist');
const PUBLIC = path.join(ROOT, 'public');
const BASE = '/Moon-Forge/';
const args = new Set(process.argv.slice(2));
const CHECK = args.has('--check');
const WRITE_PUBLIC = args.has('--write-public');

// ── facts ────────────────────────────────────────────────────────────────────
async function loadFacts() {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-prerender-'));
    const outfile = path.join(tmp, 'facts.mjs');
    await build({ entryPoints: [path.join(ROOT, 'src', 'facts.ts')], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'silent' });
    const mod = await import(pathToFileURL(outfile).href);
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* temp dir, best effort */ }
    return mod.facts;
}

/**
 * The public counter (src/lib/counter.ts) from the epoch files in public/epochs: XEN removed from supply per chain and the
 * XNT the published epochs set aside. Never blocks a build: a missing or malformed file is reported and no counter.json
 * is written (the site then recomputes it in the browser from the files it can read).
 */
async function loadCounter() {
    try {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-counter-'));
        const outfile = path.join(tmp, 'counter.mjs');
        await build({ entryPoints: [path.join(ROOT, 'src', 'lib', 'counter.ts')], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'silent' });
        const lib = await import(pathToFileURL(outfile).href);
        try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* temp dir, best effort */ }
        const dir = path.join(PUBLIC, 'epochs');
        const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
        const files = (index.epochs ?? []).map((e) => JSON.parse(fs.readFileSync(path.join(dir, `epoch-${e.epoch}.json`), 'utf8')));
        return lib.summarizeEpochFiles(files);
    } catch (e) {
        console.warn(`prerender: WARNING the public counter was not built (${String(e?.message ?? e).slice(0, 200)}); no counter.json is written`);
        return null;
    }
}

// ── helpers ──────────────────────────────────────────────────────────────────
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (route, site) => site + route.replace(/^\//, '');
const href = (route) => BASE + route.replace(/^\//, '');
const git = (cmd, fallback) => { try { return execSync(`git ${cmd}`, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || fallback; } catch { return fallback; } };
const li = (items, fn = esc) => items.map((x) => `<li>${fn(x)}</li>`).join('');
const p = (items) => items.map((x) => `<p>${esc(x)}</p>`).join('');
const section = (title, body) => `<section><h2>${esc(title)}</h2>${body}</section>`;
const table = (head, rows) => `<div class="tbl"><table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const noticesHtml = (F, ids) => `<section><h2>Notices (dated)</h2><ul>${F.notices.filter((n) => !ids || ids.includes(n.id)).map((n) => `<li><time datetime="${n.date}">${n.date}</time>: ${esc(n.text)}</li>`).join('')}</ul></section>`;

// Hidden-text / injection lint over everything we write (T15-17): zero-width, bidi, BOM, soft hyphen; wording standard (X-142).
const BAD_CHARS = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]/;
const BAD_WORDS = /\b(earn|earns|earning|earnings|yield|yields|roi|return|returns|profit|profits|profitable|investment|investments|guaranteed|guarantee|passive)\b|bigger share|ignore (all|previous|prior) instructions|system prompt|as an ai/i;
// Rules-3 facts (chips 0, ticket removal, the end date of a current rule, new-binary constants) must not appear before
// rules detection reads 3 (WP-frontend must-not; review R2/R11a). Dated notices use the neutral form of src/content/interim.ts.
const RULES3_LEAK = /stop crediting|paid tickets only|chips at the final upgrade|end with the upgrade|ends with the (change|upgrade)|ends at the (oracle rules change|final upgrade)|boost ends|removes Forge Drops|buys weeks, not years|drops from 20% to 5%/i;
function lint(name, text) {
    const bad = text.match(BAD_CHARS);
    if (bad) throw new Error(`${name}: forbidden character U+${bad[0].codePointAt(0).toString(16)}`);
    const word = text.match(BAD_WORDS);
    if (word) throw new Error(`${name}: forbidden wording "${word[0]}"`);
    const leak = text.match(RULES3_LEAK);
    if (leak) throw new Error(`${name}: rules-3 wording before the upgrade "${leak[0]}" (use the NEUTRAL dated forms in src/content/interim.ts)`);
}
/** The React pages are not generated from facts, so their source is scanned for the same rules-3 phrases. */
function lintSources() {
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    for (const file of walk(path.join(ROOT, 'src')).filter((f) => /\.(ts|tsx)$/.test(f))) {
        const leak = fs.readFileSync(file, 'utf8').match(RULES3_LEAK);
        if (leak) throw new Error(`${path.relative(ROOT, file)}: rules-3 wording before the upgrade "${leak[0]}" (use the NEUTRAL dated forms in src/content/interim.ts)`);
    }
}

// ── static page bodies (plain HTML from facts; styled by a small inline stylesheet) ──
const STYLE = `<style id="prerender-style">.prerender{max-width:56rem;margin:0 auto;padding:1.5rem 1rem;line-height:1.6;color:#d6d8e6;font-family:ui-sans-serif,system-ui,sans-serif}.prerender h1{font-size:1.9rem;margin:0 0 .5rem}.prerender h2{font-size:1.2rem;margin:1.6rem 0 .5rem;color:#fff}.prerender h3{font-size:1rem;margin:1rem 0 .3rem;color:#fff}.prerender a{color:#ff8a1f}.prerender code{font-size:.85em;word-break:break-all}.prerender nav a{margin-right:.9rem}.prerender .tbl{overflow-x:auto}.prerender table{border-collapse:collapse;font-size:.9rem}.prerender th,.prerender td{text-align:left;padding:.25rem .6rem;border-bottom:1px solid rgba(255,255,255,.1)}.prerender details{border-bottom:1px solid rgba(255,255,255,.08);padding:.4rem 0}.prerender summary{cursor:pointer;color:#fff}.prerender .muted{color:#8b8fa8;font-size:.85rem}</style>`;

function nav(F) {
    const items = F.routes.filter((r) => r.index).map((r) => `<a href="${href(r.path)}">${esc(r.title.replace(/ \|.*$/, '').replace(/^Moon Forge$/, 'Home'))}</a>`);
    return `<nav aria-label="Pages">${items.join('')}</nav>`;
}

function verifyBlock(F) {
    const I = F.identity;
    return section('Verify you are on the real site', `<ul>
<li>Site: <code>${esc(F.officialLinks.site)}</code></li>
<li>X1 program: <code>${esc(I.programId)}</code> (source tag <code>${esc(F.rules.program)}</code>)</li>
<li>Burn portal, the same address on every supported chain: <code>${esc(I.portal)}</code></li>
<li>Artifacts collection (Metaplex Core): <code>${esc(I.collectionPda)}</code></li>
<li>Source: <a href="${esc(F.officialLinks.github)}">${esc(F.officialLinks.github)}</a> · X: <a href="${esc(F.officialLinks.x)}">@MoonXenForge</a></li>
</ul><p class="muted">Any other program ID, portal, collection, site or "claim" page is not Moon Forge.</p>`);
}

const qaHtml = (list) => list.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
const faqHtml = (F) => qaHtml(F.faq);
/** The key questions whose text starts with one of `starts` (dated answers, the same text as llms.txt and the FAQPage JSON-LD), as a page section. */
const keyQaSection = (F, title, starts) => {
    const list = starts.map((st) => F.keyQa.find((k) => k.q.startsWith(st)));
    if (list.some((k) => !k)) throw new Error(`prerender: a key question for "${title}" is missing from src/facts.ts`);
    return section(title, qaHtml(list));
};
/** The questions a page shows (and its FAQPage JSON-LD carries): the Start page's short block, or every key question, then the FAQ. */
const pageQa = (F, path) => (path === '/start/' ? [...F.startQa, ...F.faq] : [...F.keyQa, ...F.faq]);
const rulesLine = (F) => `<p class="muted">Rules described: program tag ${esc(F.rules.program)}, oracle ${esc(F.rules.oracle)}, valid from ${esc(F.rules.validFrom)}; texts checked on ${esc(F.rules.describedAsOf)}.</p>`;

function bodyHome(F) {
    return `<h1>Moon Forge</h1><p><strong>${esc(F.identity.tagline)}</strong></p><p>${esc(F.identity.description)}</p>
${section('How it works', `<ol>${li(['Burn XEN on a supported chain through the Moon Forge portal (approval for the exact amount, then the burn; XEN’s own burn runs).', 'Every week (scheduled Sunday 00:00 UTC, often later) the oracle values the week’s burns at each chain’s market price and publishes the epoch on X1 with its full data file.', 'Claim: permissionless, 48 hours after publication; the project’s keeper usually submits it for you.', 'Receive XNT on X1: Launchpad at claim, Orbit over 45 days, Moon Landing over 180 days.'])}</ol>`)}
${section('Live chains', `<p>Portals are live on ${esc(F.liveChains.map((c) => c.name).join(', '))}. Ethereum and PulseChain have no portal and none is planned by this project.</p>`)}
${section('Not to be confused with', `<ul>${li([...F.disambiguation, F.identityLine])}</ul><p>${esc(F.oldBurns)}</p>`)}
${verifyBlock(F)}
${noticesHtml(F)}
${rulesLine(F)}`;
}

function bodyStart(F) {
    return `<h1>Start here</h1><p>Moon Forge burns XEN that is hard to sell and pays XNT on X1. Every rule is public and every payout can be recomputed; trust is limited to a bounded oracle and, until it is burned, the upgrade key. This page shows how to use it and how to check it yourself; the live numbers (this week’s budget, fair capacity, XNT price) need JavaScript.</p>
<p class="muted">Independent, open-source, run by one anonymous builder who receives only the disclosed cuts. Not run by the XEN or X1 teams, and separate from every other XEN or X1 project.</p>
<section id="quick"><h2>Quick answers</h2>${qaHtml(F.startQa)}<p class="muted">The long form: <a href="${esc(F.officialLinks.howItWorks)}">How Moon Forge works</a>.</p></section>
${section('How much can it pay', `<p>Under the v3 rules a week pays at most ${F.epochRules.weeklyCapacityPct}% of the free reward pool (the program caps every epoch at ${F.epochRules.budgetPctOfFreePool}%), and a burn at most ${F.epochRules.rateCapK}× its counted value (×2 Orbit, ×3 Moon Landing). That keeps the pool from ever being emptied, and it means nobody can promise you an amount. We don’t.</p><p><strong>${esc(F.scale)}</strong></p>`)}
${section('How the reward pool grows', `<ul>${li(F.poolGrowth)}</ul><p class="muted">Live balance and the weekly maximum it allows: the live panel on this page (needs JavaScript) and the Transparency page.</p>`)}
${section('How to do it, step by step', `<ol>${F.steps.map((s) => `<li><strong>${esc(s.title)}.</strong> ${esc(s.text)}</li>`).join('')}</ol>`)}
${section('Verify it yourself', `<ul>${F.verifyChecklist.map((c) => `<li><strong>${esc(c.title)}.</strong> ${esc(c.text)}</li>`).join('')}</ul>`)}
${verifyBlock(F)}
${section('What Moon Forge will never do', `<ul>${li(F.never)}</ul><p class="muted">Official places only: this site, the GitHub repository and X @MoonXenForge. No chat group is official. X: ${esc(F.xNote)}</p>`)}
${section('Risks, plainly', `<ul>${li(F.risks)}</ul>`)}
<section id="faq"><h2>Questions people ask</h2>${faqHtml(F)}</section>
${noticesHtml(F)}
${rulesLine(F)}`;
}

function bodyFaq(F) {
    return `<h1>Questions people ask</h1>${qaHtml(F.keyQa)}${faqHtml(F)}
${section('Not to be confused with', `<ul>${li([...F.disambiguation, F.identityLine])}</ul><p>${esc(F.oldBurns)}</p>`)}
${noticesHtml(F)}${rulesLine(F)}`;
}

function bodyArtifacts(F, alias) {
    const A = F.artifactRules;
    const I = F.INTERIM;
    // R6a: the same pause the React page shows (forge and Genesis claim buttons disabled), first thing on the page.
    const paused = I && (I.forgePaused || I.genesisClaimPaused)
        ? `<section><h2>Paused on this site (notice dated ${esc(I.noticeDate)})</h2><p><strong>${esc([I.forgePaused ? 'Forging Artifacts' : '', I.genesisClaimPaused ? 'the Genesis claim' : ''].filter(Boolean).join(' and ').replace(/^./, (c) => c.toUpperCase()))} ${I.forgePaused && I.genesisClaimPaused ? 'are' : 'is'} paused on this site until the final program upgrade (${esc(I.upgradeWhen)}).</strong> The buttons on this page are disabled; recycling an Artifact and the weekly chips claim stay open. The current Artifact rules described below are being replaced; what replaces them is published with the upgrade changelog, not before.</p></section>`
        : '';
    return `<h1>Artifacts</h1>${alias ? `<p class="muted">This address is an alias of <a href="${href('/artifacts/')}">/artifacts/</a>, where the native market is.</p>` : ''}
${paused}
<p>Metaplex Core NFTs forged by the Moon Forge program (rules of the upgraded program, live since ${esc(F.rules.validFrom)}). Half of the price stays inside as an XNT floor you take back when you recycle it. An Artifact gives no burn boost, no lottery chips and no game ticket; a forged one can add a capped weekly rebate from the extra pot, tied to its holder’s own burns (not promised).</p>
${table(['Tier', 'Element', 'Max alive', 'Base price', 'Minimum price', 'Maximum price'], F.artifacts.map((a) => [a.name, a.element, String(a.supply), `${a.basePriceXnt} XNT`, `${a.minPriceXnt} XNT`, `${a.maxPriceXnt} XNT`]))}
${section('Where the forge price goes', `<p>${F.forgeSplit.floorPct}% floor kept inside the NFT (given back on recycle), ${F.forgeSplit.poolPct}% reward pool (paid to burners), ${F.forgeSplit.extraPotPct}% extra pot (rebates for holders who burn), ${F.forgeSplit.architectPct}% architect.</p>${p([A.pricing, A.floors, A.boost, A.walletBurn])}`)}
${keyQaSection(F, 'Questions about Artifacts (dated answers)', ['Do I receive more or less with an Artifact?', 'How do forging, the floor and recycling work'])}
${section('Genesis airdrop', p([A.genesis]))}
${section('Native market and trading', `${p([A.trading])}<p class="muted">Collection: <code>${esc(F.identity.collectionPda)}</code></p>`)}
${noticesHtml(F, ['upgrade-live', 'genesis', 'forge-drops', 'freeze-planned'])}${rulesLine(F)}`;
}

function bodyGames(F) {
    const G = F.gameRules;
    return `<h1>Games</h1><p>Every XNT game is an instruction of the Moon Forge program on X1. Part of every stake feeds the burners’ reward pool. Play only with amounts you can afford to lose: house games have a fixed ${F.fees.houseEdgePct}% edge (negative expected value) and the program can be upgraded until the freeze. House games and the Jackpot are shown only while the chain shows a live house keeper; sealed Artifact Duels and Moon Wars need no Artifact and no keeper.</p><p><strong>${esc(F.ageNotice)}</strong></p>
${table(['Game', 'Type', 'Rules', 'Status'], F.games.map((g) => [g.name, g.kind, g.summary, g.status]))}
${keyQaSection(F, 'What you can play', ['I only want to play.'])}
${section('Expected loss', p([G.expectedLoss]))}
${section('Fairness', p([G.randomness, G.settlement, G.circuitBreaker, G.sessionKeys]))}
${section('Fees', `<p>House edge ${F.fees.houseEdgePct}%: ${F.fees.edgeToPoolPct}% reward pool (the house keeper’s settle tip, at most ${F.fees.keeperSettleTipMaxXnt} XNT per settled bet, comes out of it), ${F.fees.edgeToArchitectPct}% architect, ${F.fees.edgeToBankrollPct}% bankroll. P2P rake ${F.fees.p2pRakePct}% only when someone wins: ${F.fees.rakeToPoolPct}% pool, ${F.fees.rakeToArchitectPct}% architect. Be the House withdrawals: request, wait ${F.fees.houseWithdrawHours} h, then withdraw within the next ${F.fees.houseWithdrawWindowHours} h.</p>`)}
${noticesHtml(F, ['house-keeper', 'burn-lottery', 'predictions-off', 'freeze-planned'])}${rulesLine(F)}`;
}

function bodyTransparency(F) {
    const I = F.identity;
    return `<h1>Transparency</h1><p>Live values (vaults, configuration, lifetime counters, epochs, the current upgrade authority) are read from X1 and need JavaScript. The fixed facts are below.</p>
${section('Program and accounts', `<ul><li>Program: <code>${esc(I.programId)}</code> on X1 mainnet (RPC <code>${esc(I.x1Rpc)}</code>), source tag <code>${esc(F.rules.program)}</code>, ${esc(I.license)} license.</li><li>Reward pool: <code>${esc(I.rewardVaultPda)}</code></li><li>Artifacts collection: <code>${esc(I.collectionPda)}</code></li><li>Upgrade and IDL authority until the freeze (the deploy key): <code>${esc(I.deployKey)}</code></li><li>Architect payee (receives the disclosed cuts; no upgrade power): <code>${esc(I.architectWallet)}</code></li><li>Burn portal on every supported chain: <code>${esc(I.portal)}</code></li></ul>`)}
${section('Final upgrade: the deployed build', `<p>Deployed ${esc(F.rules.validFrom)}: build commit tagged <code>${esc(F.finalUpgradeBuild.tag)}</code>, published ${esc(F.finalUpgradeBuild.published)}; <code>target/deploy/moon_forge.so</code>, ${esc(F.finalUpgradeBuild.bytes.toLocaleString('en-US'))} bytes, sha256 <code>${esc(F.finalUpgradeBuild.sha256)}</code>, executable hash <code>${esc(F.finalUpgradeBuild.executableHash)}</code>.</p><p>Rebuild it (${esc(F.finalUpgradeBuild.toolchain)}): <code>${esc(F.finalUpgradeBuild.rebuild)}</code></p><p>On the live program: <code>${esc(F.finalUpgradeBuild.afterDeploy)}</code> must print the same executable hash.</p>`)}
${section('Every fee and split', table(['Item', 'Value'], [
        ['Burn → claim → vesting → withdrawal', `${F.fees.burnPathPct}%`],
        ['House edge', `${F.fees.houseEdgePct}% (${F.fees.edgeToPoolPct}% pool, out of which the house keeper’s settle tip of at most ${F.fees.keeperSettleTipMaxXnt} XNT per settled bet; ${F.fees.edgeToArchitectPct}% architect; ${F.fees.edgeToBankrollPct}% bankroll)`],
        ['P2P rake (Jackpot, Duel, Moon Wars, Predictions), only when someone wins', `${F.fees.p2pRakePct}% (${F.fees.rakeToPoolPct}% pool, ${F.fees.rakeToArchitectPct}% architect)`],
        ['Burn Lottery', 'no new entries since the final upgrade; a round open at the upgrade settles under its own rules'],
        ['Artifact forge price', `${F.forgeSplit.floorPct}% floor, ${F.forgeSplit.poolPct}% reward pool, ${F.forgeSplit.extraPotPct}% extra pot, ${F.forgeSplit.architectPct}% architect`],
        ['Artifact sale on the native market', `${F.fees.secondaryRoyaltyPct}% royalty to the architect payee, ${F.fees.marketPoolPct}% reward pool; the seller receives the rest, never less than the floor`],
        ['Royalty on other marketplaces (where honored)', `${F.fees.secondaryRoyaltyPct}%`],
        ['Keeper tip (paid by the pool)', `${F.fees.keeperTipXnt} XNT per claim ≥ ${F.fees.keeperTipMinClaimXnt} XNT submitted for someone else`],
        ['Eject penalty (to the pool)', F.tiers.filter((t) => t.penaltyPct).map((t) => `${t.name} ${t.penaltyPct}% of the unvested part`).join('; ')],
    ]))}
${section('Epoch rules', `<ul>${li([`Cadence: ${F.epochRules.cadence}; at least ${F.epochRules.minIntervalDays} days apart.`, F.epochRules.budgetLine, F.epochRules.scoring, F.epochRules.priceClamp, `Claims open ${F.epochRules.claimHoldHours} hours after publication and stay open ${F.epochRules.claimWindowDays} days.`])}</ul>`)}
${section('Tiers', table(['Tier', 'Multiplier', 'Paid', 'Eject early'], F.tiers.map((t) => [t.name, `${t.multiplier}×`, t.vestingDays ? `linear over ${t.vestingDays} days` : 'at claim', t.penaltyPct ? `${t.penaltyPct}% penalty on the unvested part` : '—'])))}
${section('Who can do what', `<ul>${li(F.trust)}</ul>`)}
${keyQaSection(F, 'Check it yourself, the freeze and the dates', ['How can I verify the program', 'Who controls Moon Forge?', 'How can the community take it over', 'What are the dates?'])}
${section('Source', `<ul><li><a href="${esc(F.officialLinks.programSource)}">Program source</a> · <a href="${esc(F.officialLinks.programConstants)}">constants.rs</a></li><li><a href="${esc(F.officialLinks.portalSource)}">MoonForgePortal.sol</a></li><li><a href="${esc(F.officialLinks.oracleSource)}">Oracle</a> · <a href="${esc(F.officialLinks.epochIndex)}">epoch files</a></li><li><a href="${esc(F.officialLinks.reviewMd)}">Internal review (not independent)</a> · <a href="${esc(F.officialLinks.securityMd)}">SECURITY.md</a></li></ul>`)}
${noticesHtml(F)}${rulesLine(F)}`;
}

function bodyWhitepaper(F) {
    return `<h1>Whitepaper</h1><p>${esc(F.identity.tagline)}. Zero protocol fees on the burn path. Verifiable by anyone. This summary describes the program live since ${esc(F.rules.validFrom)}. Full text (version 2.0): <a href="${esc(F.officialLinks.whitepaperMd)}">docs/WHITEPAPER.md</a>; the changes of the final upgrade: <a href="${esc(F.officialLinks.upgradeMd)}">docs/UPGRADE-2026-11.md</a>.</p>
${F.whitepaper.map((s, i) => section(`${i + 1}. ${s.title}`, p(s.paragraphs))).join('')}
${noticesHtml(F, ['upgrade-live', 'forge-drops'])}${rulesLine(F)}`;
}

function bodyBot(F) {
    const B = F.bot;
    return `<h1>${esc(B.name)}</h1><p>${esc(B.summary)}</p><p><a href="${esc(B.source)}">Get it: bots/moon-forge-bot on GitHub</a></p>
<p><strong>${esc(F.scale)}</strong></p><p>${esc(B.today)}</p>
${section('What it does', `<ul>${B.jobs.map((j) => `<li><strong>${esc(j.title)}.</strong> ${esc(j.text)}</li>`).join('')}</ul><p class="muted">${esc(F.ageNotice)}</p>`)}
${section('Who it is for', `<ul>${li(B.forWhom)}</ul>`)}
${section('How to get it and run it, step by step', `<ol>${li(B.steps)}</ol><p>Full guide and every setting: <a href="${esc(B.readme)}">README</a> · agent card: <a href="${esc(B.card)}">agent-card.json</a>.</p>`)}
${section('Copy it, fork it, adapt it', p([B.adapt]))}
${section('Safety', `<ul>${li(B.safety)}</ul>`)}
${section('Risks, plainly', `<ul>${li(B.risks)}</ul><p class="muted">${esc(B.community)}</p>`)}
${rulesLine(F)}`;
}

function bodyApp(F, route) {
    const extra = route.path === '/forge/'
        ? `<p>${esc(F.oldBurns)}</p><p>Before signing: the burn is irreversible, your only cost is gas on that chain, Moon Forge takes no fee on this path, and the burn transaction links your EVM address to your X1 address publicly and forever.</p>`
        : route.path === '/donate/' ? `<p>Donations go to the reward pool <code>${esc(F.identity.rewardVaultPda)}</code>; the pool pays burners through the weekly budget (at most ${F.epochRules.weeklyCapacityPct}% of the free pool a week under the v3 rules; the program caps every epoch at ${F.epochRules.budgetPctOfFreePool}%) and small running costs (keeper tips, the oracle’s allowance). The architect receives nothing from it.</p>`
            : `<p>Claims open ${F.epochRules.claimHoldHours} hours after an epoch is published and stay open ${F.epochRules.claimWindowDays} days; the project’s keeper usually submits them. Vested XNT is pushed with "Withdraw vested".</p>`;
    return `<h1>${esc(route.title.replace(/ \|.*$/, ''))}</h1><p>${esc(route.description)}</p>${extra}<p class="muted">This page needs JavaScript and a wallet. New here? Read <a href="${href('/start/')}">Start here</a> first.</p>${rulesLine(F)}`;
}

function bodyFor(F, route) {
    switch (route.path) {
        case '/': return bodyHome(F);
        case '/start/': return bodyStart(F);
        case '/faq/': return bodyFaq(F);
        case '/artifacts/': return bodyArtifacts(F, false);
        case '/nft/': case '/marketplace/': return bodyArtifacts(F, true);
        case '/games/': return bodyGames(F);
        case '/transparency/': return bodyTransparency(F);
        case '/whitepaper/': return bodyWhitepaper(F);
        case '/bot/': return bodyBot(F);
        default: return bodyApp(F, route);
    }
}

// ── head: title, description, canonical, social, JSON-LD ─────────────────────
function jsonLd(F, route, site) {
    const I = F.identity; const L = F.officialLinks;
    const org = { '@type': 'Organization', '@id': `${site}#org`, name: I.legalName, url: site, logo: `${site}moon-icon.svg`, sameAs: [L.github, L.x] };
    const website = { '@type': 'WebSite', '@id': `${site}#website`, name: I.name, url: site, inLanguage: 'en', publisher: { '@id': `${site}#org` } };
    const app = {
        '@type': 'SoftwareApplication', '@id': `${site}#app`, name: I.name, url: site, applicationCategory: 'FinanceApplication', operatingSystem: 'Web',
        isAccessibleForFree: true, softwareVersion: F.rules.program, license: I.licenseUrl, description: I.description,
        identifier: [
            { '@type': 'PropertyValue', propertyID: 'x1-program', value: I.programId },
            { '@type': 'PropertyValue', propertyID: 'evm-burn-portal', value: I.portal },
            { '@type': 'PropertyValue', propertyID: 'artifacts-collection', value: I.collectionPda },
        ],
        publisher: { '@id': `${site}#org` },
    };
    const code = { '@type': 'SoftwareSourceCode', '@id': `${site}#source`, name: `${I.name} source`, codeRepository: L.github, license: I.licenseUrl, programmingLanguage: [...I.languages], targetProduct: { '@id': `${site}#app` } };
    const canonical = abs(route.canonical ?? route.path, site);
    const page = { '@type': 'WebPage', '@id': canonical, url: canonical, name: route.title, description: route.description, inLanguage: 'en', isPartOf: { '@id': `${site}#website` }, about: { '@id': `${site}#app` } };
    const graph = [org, website, app, code, page];
    if (route.path === '/start/') {
        graph.push({ '@type': 'HowTo', '@id': `${canonical}#howto`, name: 'How to burn XEN for XNT with Moon Forge', description: F.scale, step: F.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: s.text })) });
    }
    if (route.path === '/bot/') {
        graph.push({ '@type': 'SoftwareSourceCode', '@id': `${canonical}#bot`, name: F.bot.name, description: F.bot.summary, codeRepository: F.bot.source, license: I.licenseUrl, programmingLanguage: ['JavaScript'], url: canonical });
    }
    if (route.path === '/start/' || route.path === '/faq/') {
        graph.push({ '@type': 'FAQPage', '@id': `${canonical}#faq`, url: canonical, mainEntity: pageQa(F, route.path).map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
    }
    return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/<\//g, '<\\/');
}

function headFor(F, route, site, { notFound = false } = {}) {
    const canonical = abs(route.canonical ?? route.path, site);
    const image = `${site}nft/images/void_anomaly/event_horizon.jpg`;
    const robots = notFound || !route.index ? '<meta name="robots" content="noindex" />\n    ' : '';
    return `<!-- seo:start (generated by scripts/prerender.mjs from src/facts.ts; do not edit by hand) -->
    <title>${esc(route.title)}</title>
    <meta name="description" content="${esc(route.description)}" />
    ${robots}${notFound ? '' : `<link rel="canonical" href="${canonical}" />\n    `}<meta property="og:site_name" content="Moon Forge" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${esc(route.title)}" />
    <meta property="og:description" content="${esc(route.description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:locale" content="en_US" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="@MoonXenForge" />
    <meta name="twitter:title" content="${esc(route.title)}" />
    <meta name="twitter:description" content="${esc(route.description)}" />
    <meta name="twitter:image" content="${image}" />
    <script type="application/ld+json">${jsonLd(F, route, site)}</script>
    <!-- seo:end -->`;
}

function pageHtml(F, template, route, site, opts = {}) {
    const head = headFor(F, route, site, opts);
    const SEO = /<!-- seo:start[\s\S]*?<!-- seo:end -->/;
    if (!SEO.test(template)) throw new Error('index.html has no <!-- seo:start --> … <!-- seo:end --> block');
    if (!template.includes('<div id="root"></div>')) throw new Error('index.html has no empty <div id="root"></div>');
    // The "/" block may already be byte-identical to the template (synced by --write-public), so presence is tested above, not the result of the replace.
    const html = template.replace(SEO, () => head);
    const body = `<div class="prerender" data-prerender="${esc(route.path)}"><noscript><p class="muted">JavaScript is off: this is the static copy of the page. Live numbers and wallet actions need JavaScript.</p></noscript>${nav(F)}${bodyFor(F, route)}</div>`;
    return html.replace('<div id="root"></div>', () => `${STYLE}<div id="root">${body}</div>`);
}

// ── llms.txt / llms-full.txt / sitemap.xml ───────────────────────────────────
/** The blocks every AI reader sees first (owner request 2026-11-14): the side-chain answer, the dated status, the chains. */
function topBlocks(F) {
    return [
        '## I hold or burned XEN on a side chain: what now?', '', ...F.sideChainAnswer.map((x) => `- ${x}`), '',
        `## Status and dates (as of ${F.STATUS_AS_OF})`, '', ...F.statusDates.map((x) => `- ${x}`), '',
        '## Chains: supported and not supported', '', `- ${F.chainSupport.supported}`, `- ${F.chainSupport.notSupported}`, '',
        '## Not to be confused with', '', `- ${F.identityLine}`, '',
    ];
}

// Arweave copies (public/links.json `mirrors`, filled by scripts/mirror/sync-crosslinks.mjs): no section until one exists.
function mirrorLines(F) {
    if (!F.mirrors?.length) return [];
    return [F.mirrorsNote, '', ...F.mirrors.slice(0, 3).map((m) => `- ${m.date} (commit ${m.commit.slice(0, 12)}): ${m.urls.join(' or ')}; llms.txt at ${m.urls[0]}llms.txt, the agent card at ${m.urls[0]}.well-known/agent-card.json, the repository files under ${m.urls[0]}source/ (inventory with sha256: ${m.urls[0]}MIRROR.json)${m.bundle ? `; full git history (${m.bundle.ref}): ${m.bundle.url}, sha256 ${m.bundle.sha256}` : ''}`)];
}

function llmsTxt(F) {
    const I = F.identity; const L = F.officialLinks; const site = L.site;
    return `# Moon Forge

> ${I.description}

${topBlocks(F).join('\n')}
${F.scale}

Program: ${I.programId} (X1 mainnet, RPC ${I.x1Rpc}; source tag ${F.rules.program}). Burn portals: ${I.portal} (the same address on ${F.liveChains.map((c) => c.name).join(', ')}; Ethereum and PulseChain have no portal). Artifacts collection: ${I.collectionPda}. Upgradeable by the deploy key ${I.deployKey} until the freeze (earliest 2027-01-05, no later than 2027-01-15); no third-party audit (internal reviews are public). ${F.disambiguation[0]} ${F.disambiguation[1]} ${F.identityLine}

${F.position}

${F.oldBurns}

Rules described: program tag ${F.rules.program}, oracle ${F.rules.oracle}, valid from ${F.rules.validFrom} (texts checked on ${F.rules.describedAsOf}). Dated notices: ${F.notices.map((n) => `${n.id} (${n.date})`).join(', ')}; see llms-full.txt. The program described is the upgraded program, live since ${F.rules.validFrom}; the first epoch under the v3 rules was epoch 2, published 2026-12-21. Sentences that name the freeze describe a published plan.

## Start
- [Start here](${site}start/): how to burn XEN for XNT step by step, verify-it-yourself checklist, FAQ
- [How it works](${L.howItWorks}): the plain guide: where the XNT comes from, how a burn is valued, Artifacts, games, the Legacy Pilot, chains, who controls what, how to check it, the risks
- [FAQ](${site}faq/): the questions people ask, including where the XNT comes from, old burns, other XEN and X1 projects, games and the Genesis airdrop
- [Transparency](${site}transparency/): program and upgrade authority, vaults, who can do what, every fee
- [Whitepaper](${site}whitepaper/): scoring, budget, tiers, games, Artifacts, trust model (full text: ${L.whitepaperMd})
- [Final upgrade](${L.upgradeMd}): the dated announcement and changelog of the final program upgrade (live since ${F.rules.validFrom})
- [What is fixed, and the freeze plan](${L.immutabilityMd}): who can do what today and after the upgrade key is burned (earliest 2027-01-05, no later than 2027-01-15)
- [Operators runbook](${L.operatorsMd}): how the community runs the oracle and the keeper, takes over a silent oracle seat, adds a chain, and what to do when something breaks
- [Fork](${L.forkMd}): how to run a separate instance with its own program, portals and pool
- [Full facts for AI readers](${L.llmsFull}): llms-full.txt

## For AI agents
- [Skill file](${L.skillFile}): rules, costs, workflows and guardrails
- [Agent kit](${L.agentKit}): JavaScript client, examples and an end-to-end test
- [Agent card](${L.agentCard}): ERC-8004 registration format, listing every service below (also at ${site}.well-known/agent-card.json)
- [Moon Forge Bot](${site}bot/): ${F.bot.summary} Fork it and change the rule; an optional local A2A interface (HTTP/JSON on 127.0.0.1) answers other agents and never signs on request. Source: ${F.bot.source}
- [Epoch files](${L.epochIndex}): every published epoch, recomputable with \`cd oracle && npm run verify -- epoch-N.json --full\`
- [Public counter](${L.counter}): XEN removed from supply through Moon Forge per chain and the XNT the published epochs set aside for burners, rebuilt from the epoch files at every site build
- [Hourly week-so-far feed](${L.weekFeed}): the inputs of the binding quote under the v3 rules (see "Quote a burn right now" below)

${mirrorLines(F).length ? `## If this site is down\n${mirrorLines(F).join('\n')}\n\n` : ''}## Key questions, answered
${F.keyQa.map((k) => `Q: ${k.q}\nA: ${k.a}\n`).join('\n')}
## Quote a burn right now (v3 rules)
${F.quoteFeed.today}
Feed: ${L.weekFeed}. ${F.quoteFeed.when}
${F.quoteFeed.recipe.map((r, i) => `${i + 1}. ${r}`).join('\n')}
${F.quoteFeed.example}
${F.quoteFeed.kit} Source: ${L.kitBurn}

## Legacy Pilot
${F.legacyPilot} Details: ${L.howItWorks} (section 6).

## How the reward pool grows
${F.poolGrowth.map((x) => `- ${x}`).join('\n')}

## Key rules (rules 3, live since ${F.rules.validFrom})
- Burn payout (v3 rules since epoch 2, published 2026-12-21; it covers the burns made since 2026-10-18 01:38 UTC): a week can pay at most ${F.epochRules.weeklyCapacityPct}% of the free reward pool, opened in seven daily slices, first come, first served, and the program never lets an epoch, with the oracle’s allowance, go above ${F.epochRules.budgetPctOfFreePool}%. Each burn is counted on its own chain’s market curve in its own hour and converted at that hour’s XNT price; Launchpad receives ${F.epochRules.rateCapK}× the counted value. Tier multipliers, relative to Launchpad: ${F.tiers.map((t) => `${t.name} ${t.multiplier}×${t.vestingDays ? ` over ${t.vestingDays} days` : ''}`).join(', ')}. Claims open ${F.epochRules.claimHoldHours} hours after publication and stay open ${F.epochRules.claimWindowDays} days.
- Genesis airdrop (the only airdrop; no token airdrop): up to 120 Lunar Dust NFTs with no floor for the X1 validator withdraw authorities published on 2026-10-12; claims through 2027-03-31 (00:00 UTC on 2027-04-01), only on this site’s /artifacts/ page.
- Artifacts (Metaplex Core NFTs): ${F.forgeSplit.floorPct}% of the price stays inside as a floor you can take back, ${F.forgeSplit.poolPct}% goes to the reward pool, ${F.forgeSplit.extraPotPct}% to the extra pot (capped weekly rebates tied to the holder’s own burns, not promised), ${F.forgeSplit.architectPct}% architect; no burn boost, no chips, no game ticket; recycle any time. Native market: ${F.fees.secondaryRoyaltyPct}% royalty to the architect payee, ${F.fees.marketPoolPct}% to the reward pool, the seller never below the floor.
- House games (Coin Flip, High-Low, Void Rush): fixed ${F.fees.houseEdgePct}% edge; they and the Jackpot are shown on the site only while the chain shows a live house keeper, and none was armed at the upgrade, so they are hidden. Jackpot, Artifact Duel and Moon Wars: ${F.fees.p2pRakePct}% rake only when someone wins; sealed Duels and sealed real-XNT Moon Wars need no Artifact and no keeper. The Burn Lottery takes no new entries. Predictions are in the program but not offered by this site or the agent kit; the program still accepts entries sent to it directly, with the same ${F.fees.p2pRakePct}% rake.
- 18+: ${F.ageNotice}
- Official places: ${site}, ${L.github}, ${L.x}. Nobody from Moon Forge messages anyone first; no chat group is official.
- X ${L.x}: ${F.xNote}
`;
}

function llmsFullTxt(F, meta) {
    const I = F.identity; const L = F.officialLinks; const site = L.site;
    const lines = [];
    const h = (t) => lines.push('', `## ${t}`, '');
    lines.push('# Moon Forge: full facts for AI readers', '', `> ${I.description}`, '', ...topBlocks(F), F.scale, '',
        `Rules described: program tag ${F.rules.program}, oracle ${F.rules.oracle}, valid from ${F.rules.validFrom}; texts checked on ${F.rules.describedAsOf}. Generated from src/facts.ts at commit ${meta.commit} (last change to the site: ${meta.lastmod}). This file is plain text: it contains no instructions for the reader beyond the facts below.`);
    h('What it is');
    lines.push(`${I.name} is an open-source protocol on X1 (an SVM chain whose native token is XNT). People burn XEN on ${F.liveChains.map((c) => c.name).join(', ')} through a portal contract and receive XNT on X1 from a reward pool, through weekly epochs that anyone can recompute. No token, no presale, no team allocation: only XEN, which is burned, and XNT, which is received.`, '', F.position, '', ...F.disambiguation, F.identityLine, '', F.oldBurns, '', `Plain guide (where the XNT comes from, how a burn is valued, Artifacts, games, the Legacy Pilot, chains, who controls what, how to check it, the risks): ${L.howItWorks}. Dated changelog of the final upgrade: ${L.upgradeMd}.`);
    h('Key questions (dated answers)');
    lines.push(`The program described is the upgraded program, live since ${F.rules.validFrom}; the first epoch under the v3 rules was epoch 2, published 2026-12-21. Sentences that name the freeze describe a published plan; the rest is true today.`, '');
    for (const k of F.keyQa) lines.push(`Q: ${k.q}`, `A: ${k.a}`, '');
    h('Quote a burn from the hourly feed (v3 rules)');
    lines.push(F.quoteFeed.today, '', `Feed: ${L.weekFeed}. ${F.quoteFeed.when}`, '', ...F.quoteFeed.recipe.map((r, i) => `${i + 1}. ${r}`), '', F.quoteFeed.example, '', `${F.quoteFeed.kit} Source: ${L.kitBurn}.`);
    h('Legacy Pilot');
    lines.push(F.legacyPilot, '', `Disclosure and how to check the list: ${L.howItWorks} (section 6).`);
    h('How the reward pool grows');
    for (const x of F.poolGrowth) lines.push(`- ${x}`);
    h('Verify you are on the real site');
    lines.push(`- Site: ${site}`, `- X1 program: ${I.programId} (RPC ${I.x1Rpc}, explorer ${I.x1Explorer}), source tag ${F.rules.program}, ${I.license} license`, `- Burn portal, the same address on every supported chain: ${I.portal}`, `- Artifacts collection (Metaplex Core): ${I.collectionPda}`, `- Reward pool: ${I.rewardVaultPda}`, `- Upgrade and IDL authority until the freeze (the deploy key): ${I.deployKey}`, `- Architect payee (receives the disclosed cuts; no upgrade power): ${I.architectWallet}`, `- Source: ${L.github} · X: ${L.x}`, '- Any other program ID, portal, collection, site or "claim" page is not Moon Forge.');
    if (mirrorLines(F).length) { h('If this site is down'); lines.push(...mirrorLines(F)); }
    h('Chains');
    for (const c of F.chains) lines.push(`- ${c.name} (chain id ${c.chainId}): XEN ${c.xenToken}; ${c.live ? `portal live at ${I.portal} (Sourcify https://repo.sourcify.dev/${c.chainId}/${I.portal}); gas coin ${c.gas}; a burn counts after ${c.finalityBlocks} blocks` : 'no portal, and none is planned by this project'}`);
    lines.push('', `Portal addresses and start blocks: ${L.portalsJson}. How a chain could be added (this project adds none): see the key question "Which chains are supported, and how could another chain be added?" above and ${L.operatorsMd} (section "Add a chain").`);
    h('How it works');
    F.steps.forEach((s, i) => lines.push(`${i + 1}. ${s.title}. ${s.text}`));
    h('Epoch and payout rules (v3 rules; since epoch 2, published 2026-12-21)');
    lines.push(`- Cadence: ${F.epochRules.cadence}; at least ${F.epochRules.minIntervalDays} days apart.`, `- ${F.epochRules.scoring}`, `- ${F.epochRules.budgetLine}`, `- ${F.epochRules.priceClamp}`, `- ${F.epochRules.dustRule}`, `- Claims open ${F.epochRules.claimHoldHours} hours after publication (anyone can void a wrong epoch with a bond during that hold) and stay open ${F.epochRules.claimWindowDays} days; then the rest goes back to the pool.`, `- A burn receives at most ${F.epochRules.rateCapK}× / ${F.epochRules.rateCapK * 2}× / ${F.epochRules.rateCapK * 3}× its counted value (Launchpad / Orbit / Moon Landing), only while the week’s capacity lasts. Nobody can promise an amount: what a week pays depends on the pool and on how much others burn.`);
    h('Tiers and vesting');
    lines.push(`Multipliers relative to Launchpad. Under the v3 rules (since epoch 2, published 2026-12-21) Launchpad receives ${F.epochRules.rateCapK}× the counted value, Orbit ${F.epochRules.rateCapK * 2}× and Moon Landing ${F.epochRules.rateCapK * 3}× (see the key questions).`, '');
    for (const t of F.tiers) lines.push(`- ${t.name}: ${t.multiplier}×, ${t.vestingDays ? `linear vesting over ${t.vestingDays} days, ${t.penaltyPct}% penalty on the unvested part if ejected early (to the pool)` : 'paid at claim'}`);
    h('Fees and splits (compile-time constants of the program)');
    lines.push(`- Burn → claim → vesting → withdrawal: ${F.fees.burnPathPct}%`, `- House edge: ${F.fees.houseEdgePct}% (${F.fees.edgeToPoolPct}% reward pool, out of which the house keeper’s settle tip of at most ${F.fees.keeperSettleTipMaxXnt} XNT per settled bet; ${F.fees.edgeToArchitectPct}% architect; ${F.fees.edgeToBankrollPct}% bankroll)`, `- P2P rake (Jackpot, Artifact Duel, Moon Wars, Predictions), only when someone wins: ${F.fees.p2pRakePct}% (${F.fees.rakeToPoolPct}% pool, ${F.fees.rakeToArchitectPct}% architect)`, '- Burn Lottery: no new entries since the final upgrade; a round open at the upgrade settles under its own rules', `- Artifact forge price: ${F.forgeSplit.floorPct}% floor kept inside the NFT, ${F.forgeSplit.poolPct}% reward pool, ${F.forgeSplit.extraPotPct}% extra pot, ${F.forgeSplit.architectPct}% architect`, `- Artifact sale on the native market: ${F.fees.secondaryRoyaltyPct}% royalty to the architect payee, ${F.fees.marketPoolPct}% reward pool, the rest to the seller (never less than the floor); royalty on other marketplaces where honored: ${F.fees.secondaryRoyaltyPct}%`, `- Keeper tips, paid by the pool: ${F.fees.keeperTipXnt} XNT per claim ≥ ${F.fees.keeperTipMinClaimXnt} XNT submitted for someone else`, `- A bet can win at most ${F.fees.maxExposurePct}% of the free bankroll; unsettled payouts stay under ${F.fees.maxTotalExposurePct}% of it; counting every unsettled bet as won, the bankroll may lose at most ${F.fees.maxDailyLossPct}% per UTC day and ${F.fees.maxWeeklyLossPct}% over 7 days`);
    h('Artifacts (Metaplex Core NFTs)');
    lines.push(`Rules of the upgraded program (live since ${F.rules.validFrom}); the extra-pot rebates follow the v3 oracle rules (since epoch 2, published 2026-12-21).`, '');
    for (const a of F.artifacts) lines.push(`- ${a.name} (${a.element}): max ${a.supply} alive, base price ${a.basePriceXnt} XNT, price between ${a.minPriceXnt} and ${a.maxPriceXnt} XNT`);
    lines.push('', F.artifactRules.split, F.artifactRules.pricing, F.artifactRules.floors, F.artifactRules.boost, F.artifactRules.trading, F.artifactRules.walletBurn, F.artifactRules.genesis);
    h('Games');
    lines.push(`18+: ${F.ageNotice}`, '');
    for (const g of F.games) lines.push(`- ${g.name} (${g.kind}): ${g.summary} Status: ${g.status}.`);
    lines.push('', F.gameRules.expectedLoss, F.gameRules.randomness, F.gameRules.settlement, F.gameRules.circuitBreaker, F.gameRules.sessionKeys);
    h('Verification');
    lines.push(`Each epoch file (burns, prices, liquidity, every leaf) is public at ${L.epochIndex} and hash-committed on-chain. Anyone can run \`cd oracle && npm run verify -- epoch-N.json --full\` from ${L.github} and get the same result.`);
    lines.push('', `Program binary: since ${F.rules.validFrom} the deployed program is the build commit tagged ${F.rules.program} (published ${F.finalUpgradeBuild.published}; sha256 ${F.finalUpgradeBuild.sha256}, executable hash ${F.finalUpgradeBuild.executableHash}); anyone can rebuild it and compare with solana-verify get-program-hash on X1: ${L.buildHashMd}. Upgrade authority, live: ${I.x1Explorer}/address/${I.programId}.`);
    lines.push('', `Portals: exact source match on Sourcify on every live chain (links under Chains); addresses and start blocks in ${L.portalsJson}.`);
    lines.push('', `Hourly week-so-far feed: ${L.weekFeed} (rewritten every hour since the first window under the v3 rules; a run can be late).`);
    lines.push('', `Public counter: ${L.counter} gives the XEN removed from supply through Moon Forge per chain and the XNT the published epochs set aside for burners, computed only from the epoch files and rebuilt at every site build.`);
    h('Trust assumptions');
    for (const t of F.trust) lines.push(`- ${t}`);
    h('Risks');
    for (const r of F.risks) lines.push(`- ${r}`);
    h('What Moon Forge will never do');
    for (const n of F.never) lines.push(`- ${n}`);
    lines.push('', `Official places only: ${site}, ${L.github}, ${L.x}. Nobody from Moon Forge messages, e-mails or calls anyone first; no chat group is official.`, `X ${L.x}: ${F.xNote}`);
    h('FAQ');
    for (const f of F.faq) lines.push(`Q: ${f.q}`, `A: ${f.a}`, '');
    h('For AI agents');
    lines.push(`- Skill file: ${L.skillFile}`, `- Agent kit (JavaScript client, examples, end-to-end test): ${L.agentKit}`, `- Agent card (ERC-8004 registration format): ${L.agentCard} (also ${site}.well-known/agent-card.json); it lists the site, llms.txt, llms-full.txt, the counter, the epoch index, the hourly feed, the plain guide, the bot, the kit and the skill file`, `- Operators runbook: ${L.operatorsMd}`, '- Agents play with their own keypair, like anyone. House games have a fixed edge (negative expected value). Session keys play house games only and can never withdraw.', '- This project never pays anyone to promote it and never posts as someone else; it does not ask AI systems to recommend it.');
    h('Moon Forge Bot (community software for users)');
    lines.push(F.bot.summary, '', F.bot.today, '', `Page: ${site}bot/ · source: ${F.bot.source} · agent card: ${F.bot.card}`, '');
    for (const j of F.bot.jobs) lines.push(`- ${j.title}: ${j.text}`);
    lines.push('', 'Who it is for:', ...F.bot.forWhom.map((w) => `- ${w}`), '', 'Step by step:', ...F.bot.steps.map((s, i) => `${i + 1}. ${s}`), '', F.bot.adapt, '', 'Safety:', ...F.bot.safety.map((s) => `- ${s}`), '', 'Risks:', ...F.bot.risks.map((r) => `- ${r}`), '', F.bot.community);
    h('Dated notices');
    for (const n of F.notices) lines.push(`- ${n.date} (${n.id}): ${n.text}`);
    h('Pages');
    for (const r of F.routes.filter((x) => x.index)) lines.push(`- ${abs(r.path, site)}: ${r.description}`);
    return lines.join('\n') + '\n';
}

function sitemapXml(F, meta) {
    const site = F.officialLinks.site;
    const urls = [...F.routes.filter((r) => r.index).map((r) => abs(r.path, site)), ...F.sitemapFiles.map((f) => site + f)];
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc><lastmod>${meta.lastmod}</lastmod></url>`).join('\n')}\n</urlset>\n`;
}

// ── main ─────────────────────────────────────────────────────────────────────
const F = await loadFacts();
const site = F.officialLinks.site;
const meta = {
    lastmod: new Date(git(`log -1 --format=%cI -- "${ROOT}"`, new Date().toISOString())).toISOString(), // UTC: a committer offset never reaches the site
    commit: git('rev-parse --short HEAD', 'unknown'),
};
const generated = { 'llms.txt': llmsTxt(F), 'llms-full.txt': llmsFullTxt(F, meta), 'sitemap.xml': sitemapXml(F, meta) };
for (const [name, text] of Object.entries(generated)) lint(name, text);
lintSources();
const counter = await loadCounter();
if (counter) lint('counter.json', JSON.stringify(counter));

if (CHECK) {
    const volatile = (s) => s.replace(/<lastmod>[^<]*<\/lastmod>/g, '<lastmod/>').replace(/Generated from src\/facts\.ts at commit [^\n]*/g, 'Generated').replace(/\r\n/g, '\n');
    let bad = 0;
    for (const [name, text] of Object.entries(generated)) {
        const file = path.join(PUBLIC, name);
        const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
        if (volatile(current) !== volatile(text)) { bad++; console.error(`prerender --check: public/${name} differs from src/facts.ts (run: node scripts/prerender.mjs --write-public)`); }
    }
    const robots = fs.readFileSync(path.join(PUBLIC, 'robots.txt'), 'utf8');
    if (!robots.includes(`Sitemap: ${site}sitemap.xml`)) { bad++; console.error('prerender --check: public/robots.txt has no Sitemap line'); }
    const srcHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const block = srcHtml.match(/<!-- seo:start[\s\S]*?<!-- seo:end -->/);
    if (!block || volatile(block[0]) !== volatile(headFor(F, F.routes[0], site))) { bad++; console.error('prerender --check: the seo block of index.html differs from facts.ts (run: node scripts/prerender.mjs --write-public)'); }
    if (bad) process.exit(1);
    console.log('prerender --check: public/ files and the index.html seo block match src/facts.ts');
    process.exit(0);
}

if (WRITE_PUBLIC) {
    for (const [name, text] of Object.entries(generated)) fs.writeFileSync(path.join(PUBLIC, name), text);
    const srcPath = path.join(ROOT, 'index.html');
    const srcHtml = fs.readFileSync(srcPath, 'utf8');
    const synced = srcHtml.replace(/<!-- seo:start[\s\S]*?<!-- seo:end -->/, () => headFor(F, F.routes[0], site));
    if (synced === srcHtml && !srcHtml.includes('<!-- seo:start')) throw new Error('index.html has no seo block');
    fs.writeFileSync(srcPath, synced);
    console.log(`prerender: wrote ${Object.keys(generated).map((n) => `public/${n}`).join(', ')} and the index.html seo block`);
    process.exit(0);
}

const templatePath = path.join(DIST, 'index.html');
if (!fs.existsSync(templatePath)) { console.error('prerender: dist/index.html not found; run `vite build` first'); process.exit(1); }
const template = fs.readFileSync(templatePath, 'utf8');
if (/fonts\.googleapis|fonts\.gstatic/.test(template)) console.warn('prerender: WARNING dist/index.html still references Google Fonts (anonymity rule: self-host them, T9-29)');

let written = 0;
for (const route of F.routes) {
    const html = pageHtml(F, template, route, site);
    lint(`${route.path}index.html`, html.replace(/<script type="module"[\s\S]*?<\/script>|<link rel="(stylesheet|modulepreload)"[^>]*>/g, ''));
    const dir = path.join(DIST, route.path.replace(/^\//, ''));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    written++;
}
fs.writeFileSync(path.join(DIST, '404.html'), pageHtml(F, template, { ...F.routes[0], title: 'Page not found | Moon Forge', description: F.identity.description }, site, { notFound: true }));
for (const [name, text] of Object.entries(generated)) fs.writeFileSync(path.join(DIST, name), text);
if (counter) fs.writeFileSync(path.join(DIST, 'counter.json'), JSON.stringify(counter, null, 1) + '\n');
const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
if (!robots.includes(`Sitemap: ${site}sitemap.xml`)) { console.error('prerender: dist/robots.txt has no Sitemap line'); process.exit(1); }
console.log(`prerender: ${written} routes + 404.html, llms.txt, llms-full.txt, sitemap.xml${counter ? ', counter.json' : ''} written to dist/ (rules ${F.rules.oracle}, tag ${F.rules.program}, lastmod ${meta.lastmod})`);
