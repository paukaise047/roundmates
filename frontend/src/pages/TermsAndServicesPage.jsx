import Card from "../components/ui/Card"

// Standard placeholder terms for the university project. The text is generic
// boilerplate — not real legal advice — and lives in one array so the markup
// below stays short.
const sections = [
    {
        heading: "1. Acceptance of Terms",
        text: "By creating an account or using roundmates, you agree to be bound by these Terms and Services. If you do not agree with any part of these terms, you may not use the service.",
    },
    {
        heading: "2. Eligibility",
        text: "You must be at least 18 years old to use roundmates. By using the service you confirm that the information you provide during registration is accurate and that you are responsible for keeping it up to date.",
    },
    {
        heading: "3. Your Account",
        text: "You are responsible for keeping your login details confidential and for all activity that happens under your account. Please notify us immediately if you believe your account has been used without your permission.",
    },
    {
        heading: "4. Use of the Service",
        text: "You agree to use roundmates only for lawful purposes and in a way that does not infringe the rights of, or restrict the use and enjoyment of, the service by anyone else.",
    },
    {
        heading: "5. User Content",
        text: "You keep ownership of the content you upload, such as your profile photo and game results. By uploading it, you grant roundmates permission to display that content within the service so it can function as intended.",
    },
    {
        heading: "6. Prohibited Conduct",
        text: "You may not misuse the service by, for example, uploading harmful content, attempting to gain unauthorised access to other accounts, or interfering with the normal operation of the platform.",
    },
    {
        heading: "7. Termination",
        text: "We may suspend or end your access to roundmates if you break these terms. You can stop using the service at any time by deleting your account.",
    },
    {
        heading: "8. Disclaimer",
        text: "The service is provided on an \"as is\" basis without warranties of any kind. We do not guarantee that the service will always be available or free of errors.",
    },
    {
        heading: "9. Limitation of Liability",
        text: "To the extent permitted by law, roundmates is not liable for any indirect or incidental damages arising from your use of, or inability to use, the service.",
    },
    {
        heading: "10. Changes to These Terms",
        text: "We may update these terms from time to time. If we make significant changes, we will let you know through the service. Continuing to use roundmates after the changes means you accept the updated terms.",
    },
    {
        heading: "11. Contact",
        text: "If you have any questions about these terms, please contact us at support@roundmates.example.",
    },
]

export default function TermsAndServicesPage() {
    return (
        <div className="flex justify-center px-6 py-10">
            <Card className="w-full max-w-2xl">
                <h1 className="text-3xl font-bold mb-2">Terms and Services</h1>
                <p className="text-sm text-ink-muted mb-6">Last updated: June 2026</p>

                {sections.map((section) => (
                    <section key={section.heading} className="mb-6">
                        <h2 className="text-lg font-semibold mb-2">{section.heading}</h2>
                        <p className="text-sm text-ink-muted leading-relaxed">{section.text}</p>
                    </section>
                ))}
            </Card>
        </div>
    )
}
