import { escapeHtml as esc } from "./ui-utils";

type Guide = {
  title: string;
  what: string;
  when: string;
  steps: string[];
  note?: string;
};
type Faq = { question: string; answer: string };
type Category = { id: string; title: string; guides: Guide[]; faqs: Faq[] };
const g = (
  title: string,
  what: string,
  when: string,
  steps: string[],
  note?: string,
): Guide => ({ title, what, when, steps, note });
const q = (question: string, answer: string): Faq => ({ question, answer });

export const helpCategories: Category[] = [
  {
    id: "general",
    title: "General",
    guides: [],
    faqs: [
      q(
        "Is using and listing on URHIDU Campus free?",
        "Yes. URHIDU Campus has no registration, listing or subscription fees for students. Students may agree on payments directly for products or borrowing arrangements. URHIDU Campus does not handle those payments.",
      ),
      q(
        "Who can use URHIDU Campus?",
        "URHIDU Campus is for Haramaya University students. You can create an account and view general information before student verification. Verified students can use Marketplace and Lost & Found, subject to any applicable restrictions.",
      ),
      q(
        "How does student verification work?",
        "After confirming your email, open Account and complete Student verification using your HU ID details, campus, academic unit, batch and phone number. Upload clear images of both sides of your ID. The Founder reviews applications manually.",
      ),
      q(
        "Can other students see my personal information?",
        "Verified profiles can show your avatar, username, verified badge, bio, university, academic unit, batch and campus. Your full name, student ID, ID images, account email and registration phone are not public profile fields. Contact information you enter on a listing or report is revealed separately to eligible verified students.",
      ),
    ],
  },
  {
    id: "getting-started",
    title: "Getting Started",
    guides: [
      g(
        "Creating a URHIDU Campus account",
        "Create your basic URHIDU Campus account.",
        "When you are new to URHIDU Campus.",
        [
          "Choose Create account on the sign-in screen.",
          "Enter your email, username and password, then create the account.",
          "Confirm your email using the message you receive.",
          "Sign in and open Account to complete student verification.",
        ],
        "Email confirmation and student verification are separate steps.",
      ),
      g(
        "Understanding student verification",
        "The Founder reviews your HU student details.",
        "When you have received your HU student ID card.",
        [
          "Open Account, then Verification status.",
          "Choose your university, campus, academic unit and batch.",
          "Enter your name, student ID and phone, and upload both sides of your ID.",
          "Submit for review and return to the same page to see the status.",
        ],
        "A request for more information can be answered. After a rejection, one corrected resubmission is allowed.",
      ),
      g(
        "Navigating URHIDU Campus",
        "Find the main student areas.",
        "When exploring the app.",
        [
          "Use Home to open Marketplace or Lost & Found.",
          "Use Notifications for account and service notices.",
          "Open Account for your profile, settings, activity and Help Center.",
        ],
      ),
      g(
        "Understanding verified-student access",
        "Verification opens eligible student services.",
        "When a service is unavailable to your account.",
        [
          "Open Account and check Verification status.",
          "Complete or update the verification application if the page offers it.",
          "Return to Home after your application is approved.",
        ],
        "Other account or service restrictions may still apply.",
      ),
    ],
    faqs: [
      q(
        "Can I browse before verification?",
        "Basic accounts can manage their account and read general information. Marketplace and Lost & Found require verified-student access.",
      ),
      q(
        "Where can I see my verification status?",
        "Open Account, then Verification status. The page shows your application history and any information requested.",
      ),
    ],
  },
  {
    id: "marketplace",
    title: "Marketplace",
    guides: [
      g(
        "Browsing and searching Marketplace",
        "Find student listings.",
        "When looking for an item or a request.",
        [
          "Open Marketplace.",
          "Search by keyword or select a listing type, category or campus.",
          "Open a listing to see its details.",
        ],
        "Available only filters out listings marked unavailable.",
      ),
      g(
        "Publishing a For Sale listing",
        "Offer an item for sale.",
        "When you have an item to sell.",
        [
          "Open Marketplace and choose Create listing.",
          "Choose For sale, a category and an item name.",
          "Enter a price in ETB, describe the item and its condition, and add 1–4 photos.",
          "Provide a phone number or Telegram handle for publication contact, then submit.",
        ],
        "Descriptions must be 30–500 characters. Your verified campus is used automatically.",
      ),
      g(
        "Publishing a Wanted listing",
        "Tell students what you want to buy.",
        "When you are searching for an item.",
        [
          "Choose Create listing in Marketplace and select Wanted to buy.",
          "Enter a title, category, maximum budget in ETB and a 30–500 character description.",
          "Add optional photos and a publication contact, then submit.",
        ],
      ),
      g(
        "Using Borrow & Lend",
        "Offer or request paid borrowing.",
        "When an item is available for temporary use.",
        [
          "Create a listing and choose For borrow or Wanted to borrow.",
          "Enter the daily fee or maximum daily budget and a duration of 1–30 days.",
          "Complete the description and contact fields. For borrow requires 1–4 photos.",
          "Discuss the arrangement directly with the other student.",
        ],
        "URHIDU Campus does not manage a security deposit or confirm the transaction.",
      ),
      g(
        "Viewing listing details and revealing contact",
        "See a listing and its publisher’s provided contact.",
        "When you want to discuss an active listing.",
        [
          "Open the listing from Marketplace.",
          "Review its details and select Reveal contact if available.",
          "Use the phone or Telegram information to contact the publisher.",
        ],
        "Verified-student access is required. Contact information shared outside the app cannot be recalled.",
      ),
      g(
        "Understanding listing expiration",
        "Listings have a limited active lifetime.",
        "When a listing disappears from discovery.",
        [
          "Open Account, then My activity to review your listings.",
          "Check the listing status.",
          "Use the available status action or delete your own listing when appropriate.",
        ],
        "Listings normally expire after 30 days. Marking one unavailable does not confirm a sale or loan.",
      ),
    ],
    faqs: [
      q(
        "What is the difference between For Sale and Wanted?",
        "For sale offers an item at a price. Wanted to buy describes an item you seek and your maximum budget.",
      ),
      q(
        "How does Borrow & Lend work?",
        "For borrow lists a daily fee and Wanted to borrow lists a maximum daily budget. Set a duration of 1–30 days and arrange terms directly. URHIDU Campus does not manage a security deposit.",
      ),
      q(
        "How do I contact a seller?",
        "Open the listing and select Reveal contact when available. Verified students can use the publisher’s phone or Telegram details.",
      ),
    ],
  },
  {
    id: "lost-found",
    title: "Lost & Found",
    guides: [
      g(
        "Reporting a lost item",
        "Tell students about an item you lost.",
        "When you have lost something on campus.",
        [
          "Open Lost & Found and choose Report an item.",
          "Select Lost, enter the item name, category, last-seen location and date.",
          "Add a 30–500 character description and a phone or Telegram contact.",
          "Add an optional photo and submit.",
        ],
        "Avoid publishing unique details that could be used to falsely claim the item.",
      ),
      g(
        "Reporting a found item",
        "Tell students about an item you found.",
        "When you have found something on campus.",
        [
          "Choose Report an item in Lost & Found and select Found.",
          "Enter the item name, category, found location and date.",
          "Add a description, one photo and a publication contact, then submit.",
        ],
        "URHIDU Campus does not take custody or certify ownership. Avoid showing sensitive details in photos.",
      ),
      g(
        "Viewing a report and contacting its publisher",
        "Review a report and contact its publisher.",
        "When a report may relate to your item.",
        [
          "Open a Lost or Found report from the feed.",
          "Review the location, date and description.",
          "Select Reveal contact when available and use the provided phone or Telegram details.",
        ],
        "A possible match is only a suggestion and does not prove ownership.",
      ),
      g(
        "Understanding report information",
        "Read report details and possible matches.",
        "When looking for a relevant report.",
        [
          "Filter Lost & Found by type, category or campus.",
          "Open a report to read its details.",
          "Review possible matches and verify ownership privately with the other student.",
        ],
        "Reports normally expire after 30 days. Matches do not establish ownership.",
      ),
    ],
    faqs: [
      q(
        "How do I report a lost item?",
        "Open Lost & Found, choose Report an item and select Lost. Add the item, category, location, date and contact. A photo is optional.",
      ),
      q(
        "How do I report a found item?",
        "Choose Report an item and select Found. Add the required details, one photo and a contact before submitting.",
      ),
      q(
        "How can I contact someone about a report?",
        "Open the report and select Reveal contact if available. Use the phone or Telegram information provided.",
      ),
    ],
  },
  {
    id: "account",
    title: "Account",
    guides: [
      g(
        "Understanding your student profile",
        "Your profile introduces you to verified students.",
        "When checking what your profile shows.",
        [
          "Open Account and select Profile.",
          "Review your username, photo and bio.",
          "Save changes using Save profile.",
        ],
        "Verified profiles can also show university, campus, academic unit and batch.",
      ),
      g(
        "Updating account information",
        "Edit the profile information available in Account.",
        "When you want to update your bio or photo.",
        [
          "Open Account, then Profile.",
          "Edit your bio or choose a profile photo.",
          "Select Save profile.",
        ],
        "Bio length is limited to 100 characters. Student verification details are handled through the verification process.",
      ),
      g(
        "Changing your password",
        "Account includes a password-change form.",
        "When you need to change your account password.",
        [
          "Open Account and select Change password.",
          "Complete the existing form and submit it.",
          "Sign in again if prompted.",
        ],
      ),
      g(
        "Understanding username rules",
        "Your username identifies your profile.",
        "When you want to change the name shown on your profile.",
        [
          "Open Account and select Profile.",
          "Edit the Username field and save your profile.",
          "Read any message shown if the change is unavailable.",
        ],
        "Usernames use 3–20 letters, numbers or underscores. Changes are subject to the platform’s configured cooldown.",
      ),
      g(
        "Understanding restrictions and appeals",
        "Review restrictions and eligible appeals.",
        "When an account or content decision affects you.",
        [
          "Open Account and select Restrictions & appeals.",
          "Read the reason and status for the decision.",
          "If an Appeal action is available, use it to submit your explanation.",
        ],
        "An appeal does not automatically lift a restriction or restore removed content.",
      ),
    ],
    faqs: [
      q(
        "How do I change my password?",
        "Open Account and select Change password to use the existing account form.",
      ),
      q(
        "How do I change my username?",
        "Open Account, then Profile. Edit Username and select Save profile. Usernames must be 3–20 letters, numbers or underscores, and changes follow the configured cooldown.",
      ),
      q(
        "What happens if my account is restricted?",
        "Content removal affects a particular post. Activity restrictions can limit particular services or actions. Account suspension can limit account access. Read the reason and scope shown in your notice.",
      ),
      q(
        "Can I appeal an enforcement decision?",
        "Eligible decisions can be appealed from Account when an Appeal action is shown. Submit a plain-text explanation within the stated deadline. The Founder reviews appeals; a pending appeal does not automatically reverse the decision.",
      ),
    ],
  },
  {
    id: "notifications",
    title: "Notifications",
    guides: [
      g(
        "Understanding URHIDU Campus notifications",
        "Notifications show account and service updates.",
        "When you receive an update or want to check your notices.",
        [
          "Open Notifications from the navigation or Account.",
          "Read the notice and its date.",
          "Select Mark read when available.",
        ],
        "Some account, verification and enforcement notices are mandatory.",
      ),
      g(
        "Accessing notification preferences",
        "Choose email preferences for supported routine notices.",
        "When you want to adjust routine email updates.",
        [
          "Open Account and select Notifications.",
          "Review the email preference options.",
          "Save notification settings.",
        ],
        "The available options cover possible Lost & Found matches and content expiration.",
      ),
    ],
    faqs: [
      q(
        "Can I turn off all notifications?",
        "Some notices are mandatory. Account notification preferences let you adjust email for supported routine matches and expirations.",
      ),
    ],
  },
  {
    id: "installation",
    title: "App Installation",
    guides: [
      g(
        "Installing URHIDU Campus on Android",
        "Add the web app to your device.",
        "When you want to open URHIDU Campus from your home screen.",
        [
          "Open URHIDU Campus in a supported browser.",
          "Open Account and select App installation, then Install URHIDU Campus.",
          "Use the browser installation prompt if offered.",
          "Open the installed app to confirm when needed.",
        ],
        "The home banner may also appear after more than 60 seconds of foreground use.",
      ),
      g(
        "Installing URHIDU Campus on iPhone",
        "Add URHIDU Campus to the Home Screen in Safari.",
        "When using an iPhone or iPad.",
        [
          "Open URHIDU Campus in Safari.",
          "Tap Share and choose Add to Home Screen.",
          "Confirm the addition, then open URHIDU Campus from the Home Screen.",
        ],
        "Standalone mode confirms installation when the installed app is opened.",
      ),
      g(
        "Installing URHIDU Campus on desktop",
        "Install the web app from a supported desktop browser.",
        "When you want a separate app window.",
        [
          "Open Account, then App installation.",
          "Select Install URHIDU Campus and follow the browser prompt if available.",
          "If needed, use the browser’s install icon or menu option.",
        ],
        "Available options depend on your browser.",
      ),
      g(
        "Understanding the Installed status",
        "The app shows confirmation after installation is detected.",
        "When checking whether installation finished.",
        [
          "Complete the browser’s installation flow.",
          "Look for App Installed or open the installed app.",
          "Account shows Installed for five minutes after confirmation.",
        ],
        "After five minutes the installation section disappears. Dismissing the home banner alone leaves the Account option available.",
      ),
    ],
    faqs: [
      q(
        "Can I install URHIDU Campus on my phone?",
        "Yes. Use the Account installation option when your browser offers it. On iPhone, open Safari’s Share menu and choose Add to Home Screen, then open the app.",
      ),
      q(
        "Does installing URHIDU Campus require a separate application download?",
        "URHIDU Campus is an installable web application. Your browser adds it to your device; no separate app-store download is required.",
      ),
    ],
  },
  {
    id: "safety",
    title: "Safety & Platform Rules",
    guides: [
      g(
        "Using URHIDU Campus responsibly",
        "Keep campus exchanges considerate and clear.",
        "When publishing or contacting another student.",
        [
          "Describe items accurately and use appropriate photos.",
          "Arrange transactions directly and use the provided contact details responsibly.",
          "Avoid prohibited items, scams, spam and harassment.",
        ],
        "URHIDU Campus does not certify transactions or ownership.",
      ),
      g(
        "Understanding platform restrictions",
        "Restrictions can affect specific content or activities.",
        "When a service or action is unavailable.",
        [
          "Open Account and review Restrictions & appeals.",
          "Read the reason, scope and any expiry shown.",
          "Use an available appeal action if you wish to request review.",
        ],
      ),
      g(
        "Reporting inappropriate content",
        "Flag a listing or Lost & Found report for review.",
        "When content may violate platform rules.",
        [
          "Open the listing or report.",
          "Select Report and choose the relevant reason.",
          "Add context if useful and submit.",
        ],
        "A report is reviewed as an allegation and does not automatically remove content.",
      ),
      g(
        "Understanding enforcement decisions and appeals",
        "Review available information about a decision.",
        "When content has been removed or an activity restricted.",
        [
          "Read the decision notice.",
          "Open Account and look for the relevant appeal action.",
          "Submit an explanation if the decision is eligible.",
        ],
        "Eligible appeals have a 14-day deadline after notice. Founder review can uphold or overturn a decision.",
      ),
    ],
    faqs: [
      q(
        "Does a report automatically remove content?",
        "No. Reports are reviewed. A content decision can affect an individual post without restricting unrelated account activity.",
      ),
    ],
  },
];

export function helpCenterView(categoryId: string | null): string {
  const category =
    helpCategories.find((c) => c.id === categoryId) ?? helpCategories[0];
  const details = (title: string, body: string) =>
    `<details class="help-item"><summary>${esc(title)}</summary><div class="help-answer">${body}</div></details>`;
  return `<div class="page-heading"><p class="eyebrow">HELP & INFORMATION</p><h1>Help Center</h1><p>Explore guides and frequently asked questions about URHIDU Campus.</p></div>
    <button class="link-button" type="button" data-page="account">‹ Back to Account</button>
    <nav class="help-categories" aria-label="Help categories">${helpCategories
      .map(
        (c) =>
          `<a href="/?page=help&category=${c.id}" data-help-category="${c.id}" ${c.id === category.id ? 'aria-current="page"' : ""}>${esc(c.title)}</a>`,
      )
      .join("")}</nav>
    <section class="help-content"><h2>${esc(category.title)}</h2>
      ${
        category.guides.length
          ? `<h3>Guides</h3>${category.guides
              .map((guide) =>
                details(
                  guide.title,
                  `<p><strong>What it does</strong> ${esc(guide.what)}</p><p><strong>When to use it</strong> ${esc(guide.when)}</p>
        <p><strong>Steps</strong></p><ol>${guide.steps.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
        ${guide.note ? `<p><strong>Important information</strong> ${esc(guide.note)}</p>` : ""}`,
                ),
              )
              .join("")}`
          : ""
      }
      <h3>Frequently Asked Questions</h3>
      ${category.faqs.map((faq) => details(faq.question, `<p>${formatAnswer(faq.answer)}</p>`)).join("")}
    </section>`;
}

function formatAnswer(answer: string) {
  let html = esc(answer);
  for (const phrase of [
    "no registration, listing or subscription fees",
    "1–30 days",
    "Reveal contact",
  ]) {
    html = html.replace(phrase, `<strong>${phrase}</strong>`);
  }
  return html;
}
