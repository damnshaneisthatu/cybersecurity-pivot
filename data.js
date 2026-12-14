/* ============================================================
   ROADMAP DATA — edit this file by hand.
   Each item: id (unique, keep stable), title, url (optional),
   minutes (estimated study time), weeks: [start, end],
   milestone (optional, true for a goal with no study time).
   Progress is stored separately in localStorage.
   ============================================================ */
window.ROADMAP = {
  title: "Shane's Security Roadmap",
  tagline: "From designer to defensive security, one week at a time.",
  totalWeeks: 44,
  phases: [
    {
      id: "p0",
      name: "Phase 0 — Finish Google Cybersecurity course",
      months: "Weeks 1–6",
      focus: "Close out the certificate, touch every lab, and start publishing.",
      items: [
        {
          id: "p0-coursera",
          title: "Complete remaining Google Cybersecurity Certificate modules on Coursera",
          minutes: 1200,
          weeks: [1, 4]
        },
        {
          id: "p0-labs",
          title: "Do every Linux, SQL, and Python lab hands-on",
          minutes: 480,
          weeks: [1, 5]
        },
        {
          id: "p0-repo",
          title: "Create a public GitHub repo or blog for write-ups",
          minutes: 60,
          weeks: [2, 2]
        },
        {
          id: "p0-first-writeup",
          title: "Publish a first short write-up of something learned",
          minutes: 120,
          weeks: [5, 6]
        }
      ]
    },
    {
      id: "p1",
      name: "Phase 1 — Foundations",
      months: "Months 2–3",
      focus: "Networks, Linux, Windows, and the command line until they feel normal.",
      items: [
        {
          id: "p1-htb",
          title: "HTB Academy (free modules): Intro to Academy, Introduction to Information Security, Network Foundations, Linux Fundamentals, Windows Fundamentals",
          url: "https://academy.hackthebox.com",
          minutes: 420,
          weeks: [7, 9]
        },
        {
          id: "p1-thm-pre",
          title: "TryHackMe: Pre Security path",
          url: "https://tryhackme.com/paths",
          minutes: 300,
          weeks: [7, 8]
        },
        {
          id: "p1-thm-101",
          title: "TryHackMe: Cyber Security 101 path",
          minutes: 600,
          weeks: [9, 11]
        },
        {
          id: "p1-bandit",
          title: "OverTheWire Bandit, levels 0-17, then 18-34",
          url: "https://overthewire.org/wargames/bandit/",
          minutes: 360,
          weeks: [8, 12]
        },
        {
          id: "p1-networking",
          title: "Study networking: OSI model, TCP/IP, DNS, HTTP",
          minutes: 240,
          weeks: [10, 12]
        },
        {
          id: "p1-writeup",
          title: "Write-up: explain a packet capture in plain English",
          minutes: 120,
          weeks: [12, 13]
        }
      ]
    },
    {
      id: "p2",
      name: "Phase 2 — Blue-team core",
      months: "Months 4–6",
      focus: "Detection, triage, and investigations with free blue-team tooling.",
      items: [
        {
          id: "p2-soc1",
          title: "TryHackMe: SOC Level 1 path",
          minutes: 900,
          weeks: [14, 19]
        },
        {
          id: "p2-splunk",
          title: "Learn Splunk (free tier): searching, dashboards, alert triage",
          minutes: 300,
          weeks: [15, 18]
        },
        {
          id: "p2-wireshark",
          title: "Wireshark packet analysis practice",
          minutes: 240,
          weeks: [16, 19]
        },
        {
          id: "p2-ir",
          title: "Incident response basics: playbooks, IOC hunting, Blue Team Labs Online",
          minutes: 360,
          weeks: [17, 21]
        },
        {
          id: "p2-cybrary",
          title: "Cybrary free content: MITRE ATT&CK application, NIST CSF defensive security",
          url: "https://www.cybrary.it/free-content",
          minutes: 180,
          weeks: [18, 20]
        },
        {
          id: "p2-cyberdefenders",
          title: "CyberDefenders free blue-team labs",
          url: "https://cyberdefenders.org",
          minutes: 240,
          weeks: [20, 23]
        },
        {
          id: "p2-letsdefend",
          title: "LetsDefend free training",
          url: "https://letsdefend.io",
          minutes: 300,
          weeks: [21, 24]
        },
        {
          id: "p2-writeup",
          title: "Write-up: complete an investigation from alert to conclusion",
          minutes: 180,
          weeks: [24, 26]
        }
      ]
    },
    {
      id: "p3",
      name: "Phase 3 — Database security specialty",
      months: "Months 5–7 (runs alongside Phase 2)",
      focus: "Your unfair advantage: secure the database layer and prove it.",
      items: [
        {
          id: "p3-dvwa",
          title: "Set up DVWA and practice SQL injection",
          minutes: 180,
          weeks: [18, 20]
        },
        {
          id: "p3-portswigger",
          title: "PortSwigger Web Security Academy: SQL injection labs",
          url: "https://portswigger.net/web-security",
          minutes: 360,
          weeks: [19, 22]
        },
        {
          id: "p3-harden",
          title: "Harden a Postgres or MySQL instance: least-privilege roles, encryption, audit logging, backups",
          minutes: 240,
          weeks: [21, 24]
        },
        {
          id: "p3-siem",
          title: "Ship database audit logs into a SIEM",
          minutes: 180,
          weeks: [24, 26]
        },
        {
          id: "p3-detections",
          title: "Write detection rules for suspicious queries and data exfiltration",
          minutes: 240,
          weeks: [25, 28]
        },
        {
          id: "p3-classification",
          title: "Study data classification and access control concepts",
          minutes: 120,
          weeks: [27, 28]
        },
        {
          id: "p3-writeup",
          title: "Write-up: \"Securing and monitoring a database end to end\"",
          minutes: 240,
          weeks: [29, 30]
        }
      ]
    },
    {
      id: "p4",
      name: "Phase 4 — Home lab and portfolio",
      months: "Months 7–9",
      focus: "Build, break, detect, and document. This is the work that gets interviews.",
      items: [
        {
          id: "p4-homelab",
          title: "Build a home lab: Wazuh SIEM, Security Onion, pfSense with Suricata",
          minutes: 600,
          weeks: [27, 32]
        },
        {
          id: "p4-docker",
          title: "Run vulnerable apps in Docker, attack them, and write detections",
          minutes: 300,
          weeks: [28, 33]
        },
        {
          id: "p4-automation",
          title: "Write Python or Bash scripts that automate alert triage",
          minutes: 240,
          weeks: [31, 34]
        },
        {
          id: "p4-cloud",
          title: "Learn cloud and Docker security basics",
          minutes: 180,
          weeks: [32, 35]
        },
        {
          id: "p4-thm-engineer",
          title: "Optional: TryHackMe Security Engineer path",
          minutes: 360,
          weeks: [33, 38]
        },
        {
          id: "p4-portfolio",
          title: "Publish 5-8 total portfolio write-ups (scenario, evidence, analysis, recommendations)",
          minutes: 480,
          weeks: [30, 39]
        },
        {
          id: "p4-template",
          title: "Design an incident-report template and a detection dashboard to showcase design plus security skills",
          minutes: 180,
          weeks: [36, 39]
        }
      ]
    },
    {
      id: "p5",
      name: "Phase 5 — Job search",
      months: "Months 8–10",
      focus: "Turn the portfolio into offers at database and data-infrastructure companies.",
      items: [
        {
          id: "p5-resume",
          title: "Tailor resume for SOC Analyst I, Security Analyst, and Junior Security Engineer roles",
          minutes: 120,
          weeks: [31, 32]
        },
        {
          id: "p5-linkedin",
          title: "Update LinkedIn and link the portfolio",
          minutes: 60,
          weeks: [32, 32]
        },
        {
          id: "p5-apply-target",
          title: "Apply to security teams at database and data-infrastructure companies",
          minutes: 240,
          weeks: [33, 44]
        },
        {
          id: "p5-referrals",
          title: "Reach out to former tech colleagues for referrals",
          minutes: 90,
          weeks: [33, 36]
        },
        {
          id: "p5-interviews",
          title: "Practice interview questions: incident walkthroughs, log analysis, networking basics",
          minutes: 240,
          weeks: [35, 42]
        },
        {
          id: "p5-cadence",
          title: "Apply to 5 jobs per week",
          minutes: 300,
          weeks: [31, 44]
        },
        {
          id: "p5-land-job",
          title: "Land Cybersecurity job",
          milestone: true,
          minutes: 0,
          weeks: [44, 44]
        }
      ]
    }
  ],
  resources: [
    {
      title: "CISA Learning",
      description: "850+ hours of free training, mapped to the NICE workforce framework.",
      url: "https://www.cisa.gov/resources-tools/resources/cisa-learning"
    },
    {
      title: "NIST free and low-cost training",
      description: "The NICE list of online learning content. Filter by topic and cost.",
      url: "https://www.nist.gov/itl/applied-cybersecurity/nice/resources/online-learning-content"
    }
  ]
};
