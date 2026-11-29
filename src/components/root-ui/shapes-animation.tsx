import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import MotionPathPlugin from "gsap/MotionPathPlugin";
import { useRef } from "react";

gsap.registerPlugin(MotionPathPlugin);

const tracks = [
    "M640 326.204C621.679 326.204 478.504 326.204 470.391 326.204C460.25 326.204 454.649 321.947 450.902 318.201C450.841 318.14 293.835 161.134 288.091 155.39C280.85 148.149 279.661 142.145 279.661 137.796C279.661 103.299 279.661 32.2283 279.661 23.9198C279.661 15.6112 270.863 5.46989 266.465 1.4378L265.096 0.242065",
    "M391.895 377.47C369.451 354.577 321.495 307.625 317.864 304.001C313.426 299.573 310.233 295.251 310.233 290.198C310.27 270.597 310.233 230.363 310.233 226.232C310.233 222.026 309.098 216.354 305.632 212.878C254.347 161.443 151.552 58.3267 150.654 57.3392C147.905 54.3145 147.512 50.0807 147.512 46.2293V1.78347V0",
    "M315.56 377.752L194.285 256.478C184.319 246.976 181.264 242.442 181.246 234.136C181.19 208.888 181.113 155.933 181.246 146.1C181.379 136.266 177.835 130.666 176.046 129.096L50.1906 1.78348L48.4829 0.0758286",
    "M0 124.776L138.699 263.475C141.438 265.87 146.917 272.617 146.917 280.444C146.917 288.271 146.917 313.64 146.917 325.346C146.917 330.749 149.356 336.108 154.437 341.19L190.615 377.367",
    "M0.478027 212.535L31.9519 244.009C35.8336 247.89 36.9352 251.625 36.9352 257.123V377.367",
    "M640 326.204C691.236 326.204 801.496 326.204 809.609 326.204C819.75 326.204 825.351 321.947 829.098 318.201C829.159 318.14 986.165 161.134 991.909 155.39C999.15 148.149 1000.34 142.145 1000.34 137.796C1000.34 103.299 1000.34 32.2283 1000.34 23.9198C1000.34 15.6112 1009.14 5.46989 1013.54 1.4378L1014.9 0.242065",
    "M888.105 377.47C910.549 354.577 958.505 307.625 962.136 304.001C966.574 299.573 969.767 295.251 969.767 290.198C969.73 270.597 969.767 230.363 969.767 226.232C969.767 222.026 970.902 216.354 974.368 212.878C1025.65 161.443 1128.45 58.3267 1129.35 57.3392C1132.1 54.3145 1132.49 50.0807 1132.49 46.2293V1.78347V0",
    "M964.44 377.752L1085.71 256.478C1095.68 246.976 1098.74 242.442 1098.75 234.136C1098.81 208.888 1098.89 155.933 1098.75 146.1C1098.62 136.266 1102.17 130.666 1103.95 129.096L1229.81 1.78348L1231.52 0.0758286",
    "M1280 124.776L1141.3 263.475C1138.56 265.87 1133.08 272.617 1133.08 280.444C1133.08 288.271 1133.08 313.64 1133.08 325.346C1133.08 330.749 1130.64 336.108 1125.56 341.19L1089.38 377.367",
    "M1279.52 212.535L1248.05 244.009C1244.17 247.89 1243.06 251.625 1243.06 257.123V377.367",
];

const viewBoxWidth = 1280;
const viewBoxHeight = 378;
const restingStops = [[0.91, 0.16], [0.28], [0.78], [0.5], [0.8]];

const glyphs = [
    <circle r="5" vectorEffect="non-scaling-stroke" />,
    <rect x="-4.5" y="-4.5" width="9" height="9" rx="1.5" vectorEffect="non-scaling-stroke" />,
    <path d="M0 -5.5 5 5.5H-5Z" vectorEffect="non-scaling-stroke" />,
];

export default function ShapesAnimation() {
    const svg = useRef<SVGSVGElement>(null);

    useGSAP(() => {
        const artwork = svg.current;
        if (!artwork) return;

        const fitMarkers = () => {
            const { width, height } = artwork.getBoundingClientRect();
            if (!width || !height) return;
            artwork.style.setProperty("--marker-scale-x", String(viewBoxWidth / width));
            artwork.style.setProperty("--marker-scale-y", String(viewBoxHeight / height));
        };

        fitMarkers();
        const resize = new ResizeObserver(fitMarkers);
        resize.observe(artwork);

        const motion = gsap.matchMedia();
        motion.add({
            animate: "(prefers-reduced-motion: no-preference)",
            reduced: "(prefers-reduced-motion: reduce)",
        }, ({ conditions }) => {
            const timeline = gsap.timeline({ paused: true });
            artwork.querySelectorAll("[data-track]").forEach((track, index) => {
                const path = track.querySelector<SVGPathElement>("path");
                if (!path) return;

                const lane = index % restingStops.length;
                const from = lane < 3 ? 1 : 0;
                const delay = lane * 0.11;
                timeline.fromTo(path,
                    { attr: { "stroke-dashoffset": from ? -1 : 1 } },
                    { attr: { "stroke-dashoffset": 0 }, duration: 1.55, ease: "power1.out" },
                    delay
                );

                track.querySelectorAll("[data-shape]").forEach((shape, markerIndex) => {
                    const start = delay + 0.42 + markerIndex * 0.14;
                    timeline
                        .to(shape, { opacity: 1, duration: 0.36 }, start)
                        .to(shape, {
                            motionPath: {
                                path, align: path, alignOrigin: [0.5, 0.5],
                                start: from, end: restingStops[lane][markerIndex],
                            },
                            duration: 2.25,
                            ease: "power2.inOut",
                        }, start);
                });
            });

            timeline.to(artwork, { filter: "blur(0.8px)", duration: 0.45, ease: "power1.out" });

            if (conditions?.animate) timeline.play();
            else timeline.progress(1);
        });

        return () => {
            motion.revert();
            resize.disconnect();
        };
    });

    return (
        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{
                maskImage: [
                    "linear-gradient(to right, transparent, black 9%, black 91%, transparent)",
                    "linear-gradient(to bottom, transparent, black 14%, black 86%, transparent)",
                    "radial-gradient(ellipse 60% 52% at center, transparent 28%, black 96%)",
                ].join(", "),
                maskComposite: "intersect",
            }}
        >
            <svg
                ref={svg}
                viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
                preserveAspectRatio="none"
                fill="none"
                className="block size-full"
            >
                {tracks.map((track, index) => (
                    <g key={track} data-track="">
                        <path
                            d={track}
                            pathLength="1"
                            strokeDasharray="1"
                            vectorEffect="non-scaling-stroke"
                            className="stroke-link/25"
                            strokeWidth="1"
                        />
                        {restingStops[index % restingStops.length].map((stop, markerIndex) => (
                            <g key={stop} data-shape="" opacity="0">
                                <g
                                    className="fill-background stroke-link/65 [transform:scale(var(--marker-scale-x,1),var(--marker-scale-y,1))]"
                                    strokeWidth="1.35"
                                >
                                    {glyphs[(index + markerIndex) % glyphs.length]}
                                </g>
                            </g>
                        ))}
                    </g>
                ))}
            </svg>
        </div>
    );
}
