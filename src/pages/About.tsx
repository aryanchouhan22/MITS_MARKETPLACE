import { SUPPORT_CONTACT } from '../lib/site'

export default function About() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold">About and safety</h1>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">What this is</h2>
        <p>
          MITS Marketplace is a place for MITS students to buy and sell items such as books, electronics, cycles
          and hostel essentials. You chat inside the site and agree on a meeting. The site does not handle
          payments or delivery.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Staying safe</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Meet in a public, busy place on campus, ideally in daylight.</li>
          <li>Inspect the item and test it before you pay.</li>
          <li>Pay only when you have the item. Never pay in advance for something you haven't seen.</li>
          <li>Do not share passwords, OTPs or banking details with anyone.</li>
          <li>Keep your phone number and address out of listings. Use the chat.</li>
          <li>If something feels wrong, stop and report it.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Community rules</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>No harassment, threats, scams, impersonation or spam.</li>
          <li>Describe items and show photos honestly.</li>
          <li>Do not post other people's personal information.</li>
          <li>Settle disputes politely. Report instead of arguing in chat.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Items not allowed</h2>
        <p>
          Illegal or stolen goods, weapons, drugs, alcohol and tobacco, prescription medicine, counterfeit items,
          leaked exam papers or cheating services, live animals, and adult content.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Reporting</h2>
        <p>
          Use the Report button on a listing or inside a chat. Admins can hide or remove listings and suspend
          accounts. The site cannot guarantee any deal. You are responsible for your own transactions.
        </p>
        <p>Questions or appeals: {SUPPORT_CONTACT}</p>
      </section>
    </div>
  )
}