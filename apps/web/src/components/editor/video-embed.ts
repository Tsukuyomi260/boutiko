import { mergeAttributes, Node } from "@tiptap/react";
import { EMBED_HOSTS } from "@/lib/video";

declare module "@tiptap/react" {
  interface Commands<ReturnType> {
    videoEmbed: {
      /** Insère un lecteur YouTube/Vimeo (adresse déjà convertie par toEmbedUrl). */
      setVideoEmbed: (options: { src: string }) => ReturnType;
    };
  }
}

const isAllowed = (src: string | null | undefined) => {
  try {
    return Boolean(src) && EMBED_HOSTS.includes(new URL(src!).hostname);
  } catch {
    return false;
  }
};

/** Bloc vidéo : <div data-video-embed><iframe src="…"></iframe></div>. */
export const VideoEmbed = Node.create({
  name: "videoEmbed",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (el) => el.querySelector("iframe")?.getAttribute("src") ?? null,
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-video-embed]", getAttrs: (el) => (isAllowed((el as HTMLElement).querySelector("iframe")?.getAttribute("src")) ? null : false) }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { src, ...rest } = HTMLAttributes;
    return [
      "div",
      mergeAttributes(rest, { "data-video-embed": "" }),
      [
        "iframe",
        {
          src: node.attrs.src ?? src,
          title: "Vidéo",
          loading: "lazy",
          allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen",
          allowfullscreen: "true",
        },
      ],
    ];
  },

  addCommands() {
    return {
      setVideoEmbed:
        ({ src }) =>
        ({ commands }) =>
          isAllowed(src) ? commands.insertContent({ type: this.name, attrs: { src } }) : false,
    };
  },
});
