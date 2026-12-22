import { SUPPORT_CONTACT } from '../lib/site'

export default function About() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 pt-2">
      <h1 className="font-display text-3xl font-extrabold">About and safety</h1>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">What this is</h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--ink2)' }}>
          MITS Marketplace is a place for MITS students to buy and sell items such as books, electronics, cycles
          and hostel essentials. You chat inside the site and agree on a meeting. The site does not handle
          payments or delivery.
        </p>
      </section>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">Staying safe</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm" style={{ color: 'var(--ink2)' }}>
          <li>Meet in a public, busy place on campus, ideally in daylight.</li>
          <li>Inspect the item and test it before you pay.</li>
          <li>Pay only when you have the item. Never pay in advance for something you haven&apos;t seen.</li>
          <li>Do not share passwords, OTPs or banking details with anyone.</li>
          <li>Keep your phone number and address out of listings. Use the chat.</li>
          <li>If something feels wrong, stop and report it.</li>
        </ul>
      </section>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">Community rules</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm" style={{ color: 'var(--ink2)' }}>
          <li>No harassment, threats, scams, impersonation or spam.</li>
          <li>Describe items and show photos honestly.</li>
          <li>Do not post other people&apos;s personal information.</li>
          <li>Settle disputes politely. Report instead of arguing in chat.</li>
        </ul>
      </section>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">Items not allowed</h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--ink2)' }}>
          Illegal or stolen goods, weapons, drugs, alcohol and tobacco, prescription medicine, counterfeit items,
          leaked exam papers or cheating services, live animals, and adult content.
        </p>
      </section>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">Reporting</h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--ink2)' }}>
          Use the Report button on a listing or inside a chat. Admins can hide or remove listings and suspend
          accounts. The site cannot guarantee any deal. You are responsible for your own transactions.
        </p>
        <p className="text-sm font-semibold">Questions or appeals: {SUPPORT_CONTACT}</p>
      </section>
    </div>
  )
}
