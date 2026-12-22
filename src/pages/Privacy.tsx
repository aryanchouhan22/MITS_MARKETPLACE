import { SUPPORT_CONTACT } from '../lib/site'

export default function Privacy() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 pt-2">
      <h1 className="font-display text-3xl font-extrabold">Privacy</h1>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">What we store</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm" style={{ color: 'var(--ink2)' }}>
          <li>Your college email address, used to confirm you are a MITS student. It is never shown publicly.</li>
          <li>The display name you choose. It appears on your listings and in chats.</li>
          <li>Your listings, photos and messages.</li>
          <li>Reports, blocks and moderation records.</li>
        </ul>
      </section>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">Who can see what</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm" style={{ color: 'var(--ink2)' }}>
          <li>Anyone can see active and sold listings, their photos and the seller&apos;s display name.</li>
          <li>Only the two people in a chat can read it.</li>
          <li>
            Saved report excerpts are deleted 90 days after the report is closed. Chats that never had a message are
            removed after 30 days.
          </li>
          <li>
            If someone reports a chat or message, admins can read the reported message and a few messages before
            it. Admins do not browse chats otherwise.
          </li>
          <li>Other students can copy or screenshot messages. Do not share anything you want to keep private.</li>
        </ul>
      </section>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">Photos</h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--ink2)' }}>
          Photos are resized and re-saved in your browser before upload, which removes hidden data such as GPS
          location. Photos of listings are public.
        </p>
      </section>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">What we do not collect</h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--ink2)' }}>
          We do not ask for your phone number or home address, and we do not process payments or sell your data.
        </p>
      </section>

      <section className="surface-card space-y-2 p-5">
        <h2 className="font-display text-xl font-bold">Deleting your data</h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--ink2)' }}>
          Open Account and choose Delete my account. Your listings and photos are removed, your chats are closed,
          and your name and email in our records are replaced with &quot;Deleted user&quot;. Messages you already sent
          remain visible to the other person in the chat. Reports and moderation records about you may be kept.
          Your Google sign-in record is removed by an admin within 7 days. If you cannot delete your account, or
          have a question, contact {SUPPORT_CONTACT}.
        </p>
      </section>
    </div>
  )
}
