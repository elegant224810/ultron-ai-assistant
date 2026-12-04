import { getDemoYouTubeComments, getDemoYouTubeStats } from "../demo-data";
import type {
  MemoryState,
  YouTubeCommentsData,
  YouTubeIdeaItem,
  YouTubeIdeasData,
  YouTubeStatsData,
  YouTubeVideoSummary,
} from "../types";

async function youtubeGet<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `YouTube API error (${res.status}): ${body.slice(0, 180) || res.statusText}`
    );
  }
  return (await res.json()) as T;
}

interface YouTubeChannelResponse {
  items?: Array<{
    id: string;
    snippet?: { title?: string; customUrl?: string };
    statistics?: {
      subscriberCount?: string;
      viewCount?: string;
      videoCount?: string;
    };
    contentDetails?: {
      relatedPlaylists?: { uploads?: string };
    };
  }>;
}

interface PlaylistItemsResponse {
  items?: Array<{
    contentDetails?: { videoId?: string };
  }>;
}

interface VideosResponse {
  items?: Array<{
    id: string;
    snippet?: { title?: string; publishedAt?: string };
    statistics?: {
      viewCount?: string;
      likeCount?: string;
      commentCount?: string;
    };
  }>;
}

interface CommentThreadsResponse {
  items?: Array<{
    id: string;
    snippet?: {
      videoId?: string;
      topLevelComment?: {
        snippet?: {
          authorDisplayName?: string;
          textDisplay?: string;
          textOriginal?: string;
          likeCount?: number;
          publishedAt?: string;
        };
      };
    };
  }>;
}

export async function getYouTubeChannelStats(
  accessToken?: string
): Promise<YouTubeStatsData> {
  if (!accessToken) {
    return getDemoYouTubeStats();
  }

  const channelRes = await youtubeGet<YouTubeChannelResponse>(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true",
    accessToken
  );

  const channel = channelRes.items?.[0];
  if (!channel) {
    throw new Error("No YouTube channel found for the connected Google account.");
  }

  let recentVideos: YouTubeVideoSummary[] = [];
  const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads;
  if (uploadsPlaylistId) {
    const playlistRes = await youtubeGet<PlaylistItemsResponse>(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&playlistId=${encodeURIComponent(
        uploadsPlaylistId
      )}&maxResults=5`,
      accessToken
    );

    const videoIds = (playlistRes.items ?? [])
      .map((item) => item.contentDetails?.videoId)
      .filter((id): id is string => Boolean(id));

    if (videoIds.length > 0) {
      const videosRes = await youtubeGet<VideosResponse>(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(
          videoIds.join(",")
        )}`,
        accessToken
      );

      recentVideos = (videosRes.items ?? []).map((v) => ({
        id: v.id,
        title: v.snippet?.title ?? "Untitled Video",
        publishedAt: v.snippet?.publishedAt ?? "",
        views: Number(v.statistics?.viewCount ?? 0),
        likes: Number(v.statistics?.likeCount ?? 0),
        comments: Number(v.statistics?.commentCount ?? 0),
      }));
    }
  }

  return {
    kind: "youtube_stats",
    demo: false,
    channelTitle: channel.snippet?.title ?? "My YouTube Channel",
    handle: channel.snippet?.customUrl,
    subscribers: Number(channel.statistics?.subscriberCount ?? 0),
    totalViews: Number(channel.statistics?.viewCount ?? 0),
    videoCount: Number(channel.statistics?.videoCount ?? 0),
    recentVideos,
  };
}

export async function getLatestYouTubeComments(
  accessToken?: string,
  maxResults = 6
): Promise<YouTubeCommentsData> {
  if (!accessToken) {
    return getDemoYouTubeComments();
  }

  const limit = Math.min(Math.max(Number(maxResults) || 6, 1), 15);
  const channelRes = await youtubeGet<YouTubeChannelResponse>(
    "https://www.googleapis.com/youtube/v3/channels?part=id&mine=true",
    accessToken
  );
  const channelId = channelRes.items?.[0]?.id;
  if (!channelId) {
    throw new Error("No YouTube channel found for the connected Google account.");
  }

  const threadsRes = await youtubeGet<CommentThreadsResponse>(
    `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&allThreadsRelatedToChannelId=${encodeURIComponent(
      channelId
    )}&maxResults=${limit}&order=time`,
    accessToken
  );

  const videoIds = Array.from(
    new Set(
      (threadsRes.items ?? [])
        .map((t) => t.snippet?.videoId)
        .filter((id): id is string => Boolean(id))
    )
  );

  const titleMap = new Map<string, string>();
  if (videoIds.length > 0) {
    const videosRes = await youtubeGet<VideosResponse>(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(
        videoIds.join(",")
      )}`,
      accessToken
    ).catch(() => ({ items: [] }));

    for (const v of videosRes.items ?? []) {
      if (v.id && v.snippet?.title) {
        titleMap.set(v.id, v.snippet.title);
      }
    }
  }

  return {
    kind: "youtube_comments",
    demo: false,
    comments: (threadsRes.items ?? []).map((thread) => {
      const c = thread.snippet?.topLevelComment?.snippet;
      const vid = thread.snippet?.videoId ?? "";
      return {
        id: thread.id,
        author: c?.authorDisplayName ?? "Viewer",
        text: c?.textOriginal || c?.textDisplay || "",
        videoTitle: titleMap.get(vid) ?? (vid ? `Video ${vid}` : "Channel"),
        likes: Number(c?.likeCount ?? 0),
        publishedAt: c?.publishedAt ?? "",
      };
    }),
  };
}

export async function generateYouTubeUploadIdeas(
  accessToken?: string,
  memory?: MemoryState,
  topicHint?: string
): Promise<YouTubeIdeasData> {
  const stats = await getYouTubeChannelStats(accessToken).catch(() =>
    getDemoYouTubeStats()
  );

  const nicheFact = memory?.enabled
    ? memory.facts.find(
        (f) =>
          f.category === "niche" ||
          f.key.toLowerCase().includes("niche") ||
          f.key.toLowerCase().includes("topic")
      )
    : undefined;

  const niche =
    topicHint?.trim() ||
    nicheFact?.value ||
    "AI Tools, Automation & Creator Productivity";

  const topRecent = stats.recentVideos[0]?.title;

  const ideas: YouTubeIdeaItem[] = [
    {
      title: `I Automated My Entire ${niche.split(",")[0].trim()} Workflow in 24 Hours`,
      hook: "Open with a 10-second live voice demo before showing a single line of setup.",
      format: "8–10 min deep-dive + 45s Short teaser",
      whyNow: topRecent
        ? `Builds directly on momentum from "${topRecent}".`
        : "High-retention transformation format performs strongly in creator/tech feeds.",
    },
    {
      title: `3 Mistakes Killing Your ${niche.split(",")[0].trim()} Growth (And How to Fix Them)`,
      hook: "Show real analytics drop-off/before-and-after metrics in the first 15 seconds.",
      format: "6 min tactical breakdown",
      whyNow: "Pain-point framing drives strong CTR from search and browse.",
    },
    {
      title: `Build vs Buy: Free AI Stack vs Paid Tools for Solo Creators`,
      hook: "Compare actual monthly cost ($0 vs $80/mo) side-by-side on screen.",
      format: "Comparison + live benchmark",
      whyNow: "Cost-saving free-tier stacks consistently get high saves and comments.",
    },
  ];

  return {
    kind: "youtube_ideas",
    demo: stats.demo,
    niche,
    ideas,
  };
}
