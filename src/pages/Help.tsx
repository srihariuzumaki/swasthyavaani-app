import { Phone, Mail, MessageCircle, Headphones } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { AppLogo } from "@/components/ui/AppLogo";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    question: "How do I search for medicines?",
    answer: "You can search for medicines using the search bar on the home screen. You can type the name, scan a prescription using the camera, or use voice input."
  },
  {
    question: "Are the symptom suggestions accurate?",
    answer: "Our symptom checker provides general suggestions based on common symptoms. Always consult a healthcare professional for proper diagnosis and treatment."
  },
  {
    question: "How do I set medication reminders?",
    answer: "Go to the Reminders tab and tap 'Add New Reminder'. Enter the medicine name, time, and frequency to never miss a dose."
  },
  {
    question: "Is my health data secure?",
    answer: "Your reminders, profile and search history are stored on this device. Medicine lookups and voice requests are sent to the lookup service only to get an answer."
  },
  {
    question: "Which languages are supported?",
    answer: "The app supports English, Hindi, Tamil, Telugu, Bengali, Marathi, Gujarati, and Kannada. You can change the language from your profile settings."
  },
];

const contacts = [
  { icon: Phone, label: "Call us" },
  { icon: Mail, label: "Email" },
  { icon: MessageCircle, label: "Live chat" },
  { icon: Headphones, label: "Voice-guided help" },
];

const Help = () => {
  return (
    <main className="pb-nav">
      <PageHeader title="Help & Support" subtitle="We're here to help you" />

      <div className="space-y-9 px-5 pt-6">
        <section aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="text-[1.25rem] font-bold">
            Frequently asked questions
          </h2>
          <Accordion type="single" collapsible className="mt-1 w-full">
            {faqs.map((faq, index) => (
              <AccordionItem key={index} value={`item-${index}`}>
                <AccordionTrigger className="min-h-14 py-3 text-left text-[1.0625rem] font-semibold hover:no-underline">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-[1rem] leading-relaxed text-muted-foreground">{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="text-[1.25rem] font-bold">
            Contact support
          </h2>
          <p className="mt-1 text-[0.95rem] text-muted-foreground">Support channels are not connected in this demo.</p>
          <ul className="sheet mt-3 overflow-hidden">
            {contacts.map(({ icon: Icon, label }) => (
              <li key={label} className="flex min-h-14 items-center gap-4 border-b px-4 py-3 text-muted-foreground last:border-b-0">
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="flex-1 text-[1.0625rem] font-semibold">{label}</span>
                <span className="text-[0.85rem]">Not available</span>
              </li>
            ))}
          </ul>
        </section>

        <footer className="flex items-center gap-3 border-t border-border pt-6 text-muted-foreground">
          <AppLogo size="sm" />
          <p className="text-[0.9rem] leading-snug">
            <span className="font-semibold text-foreground">Swasthya Vaani</span> · Version 1.0.0
            <br />
            Your trusted healthcare companion
          </p>
        </footer>
      </div>
    </main>
  );
};

export default Help;
