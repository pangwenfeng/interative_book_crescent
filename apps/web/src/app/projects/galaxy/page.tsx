import GalaxyClient from "./galaxy-client";

export const instant = false;
export const metadata = {
  title: "Galaxy｜那颗星星不在星图上",
  description: "独立 Godot 天文冒险：观察、比较、推理，并用证据回应对手。",
};

export default function GalaxyPage() {
  return <GalaxyClient />;
}
