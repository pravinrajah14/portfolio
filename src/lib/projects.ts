import { profile, type Proj } from "@/data/profile";
import { PROJECTS, activeProjectKeys, getAllPosts, type PostMeta, type ResearchProject } from "@/lib/blog";

export type ActiveProject = ResearchProject & {
  key: string;
  card: Proj; // the matching entry in profile.projects (matched by stable project key)
  posts: PostMeta[]; // oldest first, so the page reads as a story
};

export function getActiveProjects(): ActiveProject[] {
  const posts = getAllPosts();
  return activeProjectKeys().map((key) => {
    const meta = PROJECTS[key];
    const card = profile.projects.find((p) => p.key === key);
    if (!card) {
      throw new Error(
        `active project "${key}" has no entry in profile.projects with key ${key}`,
      );
    }
    return {
      key,
      ...meta,
      card,
      posts: posts
        .filter((p) => p.project === key)
        .sort((a, b) => (a.date < b.date ? -1 : 1)),
    };
  });
}

export function getActiveProject(key: string): ActiveProject | undefined {
  return getActiveProjects().find((p) => p.key === key);
}

// Keys of featured projects, so the remaining project section can skip them.
export function activeProjectIds(): Set<string> {
  return new Set(activeProjectKeys());
}
