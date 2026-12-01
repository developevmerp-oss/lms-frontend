import type { Metadata } from "next";
import Link from "next/link";
import SiteNavbar from "@/components/layout/SiteNavbar";
import SiteFooter from "@/components/layout/SiteFooter";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Deletion | Ravishing Art Hub",
  description:
    "Privacy Policy, WhatsApp & Meta Lead Ads data practices, and User Data Deletion instructions for Ravishing Art Hub.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FFFDF9] text-stone-900 flex flex-col">
      <SiteNavbar />

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-orange-200/70 bg-white p-6 sm:p-10 shadow-[0_12px_36px_-16px_rgba(90,55,20,0.12)]">
          <div className="border-b border-stone-200 pb-6">
            <span className="inline-block rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-orange-700 border border-orange-200">
              Legal &amp; Compliance
            </span>
            <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-stone-900">
              Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-stone-500">
              Effective Date: December 1, 2026 &middot; Ravishing Art Hub (
              <Link
                href="/"
                className="text-orange-600 hover:underline font-medium"
              >
                ravishingarthub.com
              </Link>
              )
            </p>
          </div>

          <div className="mt-8 space-y-8 text-sm sm:text-base leading-relaxed text-stone-700">
            <section>
              <h2 className="text-xl font-bold text-stone-900 mb-2">
                1. Overview
              </h2>
              <p>
                Ravishing Art Hub (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or
                &ldquo;us&rdquo;) respects your privacy and is committed to
                protecting the personal information you share with us when you
                visit our website, register for free masterclasses or webinars,
                enroll in courses, or interact with our official Meta (Facebook
                &amp; Instagram) and WhatsApp channels.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-stone-900 mb-2">
                2. Information We Collect
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong>Contact &amp; Account Details:</strong> Name, email
                  address, phone / WhatsApp number, and city provided when you
                  register on our website or submit a Facebook/Instagram Lead Ad
                  form.
                </li>
                <li>
                  <strong>Learning &amp; Enrollment Data:</strong> Course
                  enrollments, progress, assignments, certificates, and support
                  inquiries inside the Student Portal.
                </li>
                <li>
                  <strong>Payment Information:</strong> Transaction references
                  processed securely via Razorpay. We do not store raw credit
                  card, debit card, or UPI PIN credentials on our servers.
                </li>
                <li>
                  <strong>Technical &amp; Analytics Data:</strong> Standard
                  browser metadata and analytics events (Meta Pixel and Google
                  Analytics) used to measure masterclass registrations and
                  improve user experience.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-stone-900 mb-2">
                3. How We Use Your Information
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Delivering course access, student login credentials,
                  certificates, and learning support.
                </li>
                <li>
                  Sending masterclass / webinar reminders, enrollment updates,
                  and requested guidance via Email and the official WhatsApp
                  Business Cloud API.
                </li>
                <li>
                  Managing inquiries received from our website and Meta Lead Ads
                  campaigns in our internal CRM.
                </li>
                <li>
                  Never selling, renting, or trading your personal data to third
                  parties.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-stone-900 mb-2">
                4. Meta (Facebook, Instagram) &amp; WhatsApp Communications
              </h2>
              <p>
                When you submit your phone number or interact with us through
                Meta Lead Ads or WhatsApp, you consent to receive relevant
                class, masterclass, and enrollment notifications. You can opt
                out of promotional WhatsApp messages at any time by replying{" "}
                <strong>STOP</strong> or <strong>UNSUBSCRIBE</strong>, and
                re-enable them anytime by replying <strong>START</strong>.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-stone-900 mb-2">
                5. Data Security &amp; Retention
              </h2>
              <p>
                We protect your data using encrypted HTTPS transport, hashed
                credentials, and restricted access controls. We retain personal
                information only as long as necessary to provide your courses,
                meet legal/accounting obligations, or until you request
                deletion.
              </p>
            </section>

            <section
              id="data-deletion"
              className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5 sm:p-6 scroll-mt-24"
            >
              <h2 className="text-xl font-bold text-stone-900 mb-2">
                6. User Data Deletion Instructions
              </h2>
              <p className="mb-3">
                In accordance with Meta Platform policies, you may request
                complete deletion of your personal data (including website
                account records, Meta Lead Ads submissions, and WhatsApp
                communication logs) at any time:
              </p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>
                  Send an email to{" "}
                  <a
                    href="mailto:vrajangnapatel@gmail.com?subject=Data%20Deletion%20Request%20-%20Ravishing%20Art%20Hub"
                    className="font-semibold text-orange-700 hover:underline"
                  >
                    vrajangnapatel@gmail.com
                  </a>{" "}
                  with the subject line{" "}
                  <strong>&ldquo;Data Deletion Request&rdquo;</strong>.
                </li>
                <li>
                  Include the full name, email address, and phone number
                  associated with your registration so we can locate your
                  records.
                </li>
                <li>
                  We will verify your request and permanently delete your
                  personal data from our active systems within{" "}
                  <strong>7 business days</strong>, then send you a
                  confirmation reply.
                </li>
              </ol>
            </section>

            <section>
              <h2 className="text-xl font-bold text-stone-900 mb-2">
                7. Contact Us
              </h2>
              <p>
                If you have questions about this Privacy Policy or how your data
                is handled, contact us at{" "}
                <a
                  href="mailto:vrajangnapatel@gmail.com"
                  className="font-semibold text-orange-600 hover:underline"
                >
                  vrajangnapatel@gmail.com
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
