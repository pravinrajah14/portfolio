import type { PreviewVariant } from "@/components/ProjectPreview";

export type Exp = {
  org: string; title: string; location: string; start: string; end: string; bullets: string[];
};
export type Proj = { key: string; name: string; bullets: string[]; link: string; tools: string[]; preview: PreviewVariant };

export const profile = {
  name: "Pravin Rajah",
  tagline: "I’m an EECS student at UC Berkeley interested in building efficient, reliable ML systems, from model compression and LLM evaluation to agents and low-level software.",
  location: "Berkeley, California",
  email: "pravin.rajah@gmail.com",
  phone: "(510) 364-4091",
  links: {
    linkedin: "https://www.linkedin.com/in/pravinrajah914",
    github: "https://github.com/pravinrajah14",
  },
  education: {
    school: "University of California, Berkeley",
    degree: "B.S. in Electrical Engineering and Computer Science",
    gradDate: "May 2028",
    awards: ["Eta Kappa Nu (EECS Honor Society)", "IEEE"],
  },

  experience: [
    {
      org: "Amazon Web Services",
      title: "Machine Learning Consultant",
      location: "Berkeley, CA",
      start: "Sep. 2026",
      end: "Present",
      bullets: [
        "Building a context-aware policy authoring pipeline combining local LLM inference, policy retrieval and clarification memory to translate natural-language requirements into validated Dogwood temporal policies.",
        "Developing solver-assisted verification to surface ambiguous requirements through generated counterexamples and integrating Dogwood enforcement with an MCP agent testbed measuring policy violations and task completion.",
        "Leading 4 consultants at UpSync Consulting, owning project scope, client communications and a 10-week technical roadmap.",
      ],
    },
    {
      org: "Amazon Web Services",
      title: "Software Engineering Intern",
      location: "Seattle, WA",
      start: "Jun. 2026",
      end: "Aug. 2026",
      bullets: [
        "Redesigned the legacy V1 Business Insights query pipeline to retrieve full product-history metrics in under 1 second.",
        "Designed and shipped an internal AWS Resilience Hub analytics dashboard that automated a manual daily process; implemented AWS CDK infrastructure, canaries and alarms to uphold a 24-hour data-staleness SLA.",
        "Delivered the project in 8 weeks versus a 12-week estimate; implemented a follow-on feature and pipeline optimizations.",
      ],
    },
    {
      org: "Oracle",
      title: "Machine Learning Consultant",
      location: "Berkeley, CA",
      start: "Feb. 2026",
      end: "May 2026",
      bullets: [
        "Built a LangGraph agent generating multi-week outdoor itineraries across 3,300+ trails with Google Calendar integration.",
        "Engineered hybrid vector, spatial and graph retrieval in Oracle 23ai for personalized trail recommendations.",
        "Shipped a full-stack application with reproducible SQL setup scripts and a Docker + OCI deployment pipeline.",
      ],
    },
    {
      org: "SAP",
      title: "Machine Learning Consultant",
      location: "Berkeley, CA",
      start: "Sep. 2025",
      end: "Dec. 2025",
      bullets: [
        "Developed a retrieval-augmented research assistant indexing 100+ articles and papers with LangChain and ChromaDB.",
        "Designed four microservices for ingestion, vector storage, retrieval and UI with sub-second query responses.",
      ],
    },
  ] as Exp[],

  leadership: [
    {
      org: "EECS Honor Society (HKN)",
      title: "External Vice President",
      location: "Berkeley, CA",
      start: "Dec. 2025",
      end: "May 2026",
      bullets: [
        "Led onboarding for 60+ prospective members across 30+ events and launched 10+ new event formats.",
        "Coordinated cross-committee operations, transitions and communications for 50+ officers across 9 committees.",
      ],
    },
  ] as Exp[],

  additionalExperience: [
    {
      org: "Berkeleytime",
      title: "Fullstack Developer",
      location: "Berkeley, CA",
      start: "Sep. 2025",
      end: "May 2026",
      bullets: [
        "Engineered a real-time notifications platform integrated into BerkeleyTime, enabling 30K+ UC Berkeley students to manage class enrollment with live updates, persistent storage, secure authentication, and a seamless user experience.",
        "Created platform coverage across 300+ UC Berkeley classes, ensuring seamless integration with course infrastructure.",
        "Designed and deployed a GraphQL API with Mongoose for notification storage, CRUD operations, and error handling.",
      ],
    },
    {
      org: "Sierra Service Project",
      title: "Board Member",
      location: "Sacramento, CA",
      start: "Oct. 2022",
      end: "Sep. 2024",
      bullets: [
        "Started an initiative that grew youth board and advisory council membership by 45%.",
        "Built programs to draw in new youth and engage the existing youth community across 4 counties.",
        "Advised on 15+ community-improvement service projects and advocated board-level approval for youth-led initiatives.",
      ],
    },
  ] as Exp[],

  projects: [
    {
      key: "chess-variants",
      name: "In-Context Learning of Unfamiliar Chess Variants",
      bullets: [
        "Coauthored a CS 182 research paper investigating whether language models learn unfamiliar rules from examples or recognize previously learned tasks, benchmarking standard chess and 13 variants.",
        "Compared LoRA-tuned Qwen2.5-7B with a 494M-parameter transformer trained from scratch, evaluating win, draw and loss predictions against 32 independent simulated game outcomes per position.",
        "Examples reduced Qwen’s prediction loss over 8x more after rule exposure in a matched-budget, single-seed control; confidence calibration removed 87% of the scratch model’s apparent improvement.",
      ],
      link: "https://github.com/anushar27/cs182-chess",
      tools: ["PyTorch", "Qwen", "LoRA", "Probabilistic evaluation"],
      preview: "chess",
    },
    {
      key: "circuit-evaluation",
      name: "AI Agent Evaluation: Circuit Simulation",
      bullets: [
        "Designed a benchmark and grader for AI agents implementing a transient circuit simulator in standard-library Python.",
        "Defined 20 test circuits with a 30-second runtime cap and 1% normalized RMS error tolerance at every probed node; independent every-cycle integration agreed within 0.16% on 7 nonlinear circuits.",
        "Developed a reference solver using implicit integration and adaptive cycle acceleration; local recheck passed all 20 circuits with a maximum error of 0.189% and a slowest runtime of 6.19 seconds.",
      ],
      link: "",
      tools: ["Python", "Numerical methods", "Agent evaluation"],
      preview: "kernel",
    },
    {
      key: "model-compression",
      name: "Mixed-Precision Model Compression",
      bullets: [
        "Evaluated layer sensitivity to simulated 4-bit weight quantization on ResNet-18 across 2,048 held-out images.",
        "Increased classification accuracy from 36.87% to 54.59% by upgrading just 0.396% of model weights to 8-bit precision, averaging 4.016 bits per weight.",
        "Recovered 15.48 percentage points of accuracy via activation-aware calibration of two sensitive layers using three separate calibration subsets, maintaining uniform 4-bit precision without retraining. No hardware speedup or measured memory saving is claimed.",
      ],
      link: "",
      tools: ["Python", "PyTorch", "Quantization"],
      preview: "quantization",
    },
    {
      key: "jev-gate",
      name: "Selective Routing & Confidence Calibration",
      bullets: [
        "Built a small synthetic Mixture-of-Experts study comparing sparse dispatch, calibrated confidence, and learned deferral across disjoint contexts.",
        "Evaluates independently trained fallback models and their accuracy–compute tradeoffs, with paired-seed controls.",
        "Includes calibration, risk–coverage, and specialization experiments; see the synchronized README for current results and limitations.",
      ],
      link: "https://github.com/pravinrajah14/jev-exploration",
      tools: ["Python", "PyTorch", "MoE"],
      preview: "router",
    },
    {
      key: "sim_exploration",
      name: "Training-Step Latency Modeling for Accelerators",
      bullets: [
        "Built an analytical model of transformer training-step latency, covering forward and backward compute, memory traffic, and optimizer updates.",
        "Cross-checked a mapping against Timeloop and compared calibrated predictions with measured NVIDIA T4 timings.",
        "Compares aggregate and per-phase errors, including optimizer prediction limitations; see the synchronized README for the latest evaluation.",
      ],
      link: "https://github.com/pravinrajah14/sim-exploration",
      tools: ["Python", "PyTorch", "CUDA", "Timeloop"],
      preview: "systolic",
    },
    {
      key: "pintos",
      name: "PintOS Operating System",
      bullets: [
        "Implemented priority-based thread scheduling and nested-lock priority donation to address priority inversion.",
        "Added user-process support and virtual memory management with demand paging and dynamic stack growth.",
        "Extended the file system with extensible inodes, directory support and a cached block layer.",
      ],
      link: "",
      tools: ["C", "x86", "Operating systems"],
      preview: "kernel",
    },
  ] as Proj[],

  skills: {
    languages: ["Python", "C++", "C", "Java", "TypeScript", "Rust", "SQL", "x86 assembly"],
    ml: ["PyTorch", "HF Transformers", "CUDA", "LoRA", "NumPy", "scikit-learn", "TensorFlow", "OpenCV", "LangGraph", "LangChain"],
    systems: ["AWS", "CDK", "Docker", "Kubernetes", "Terraform", "Oracle 23ai", "DynamoDB", "GraphQL", "React", "Node.js", "Ollama"],
    courses: ["Machine Learning", "Deep Learning", "Computer Vision", "Operating Systems", "Computer Architecture", "Probability", "Algorithms"],
  },
};
