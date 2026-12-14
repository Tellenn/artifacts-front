import { notFound } from "next/navigation";
import { BackendHttpError, fetchCharacterDetail } from "@/lib/api";
import { ArtifactsCharacter } from "@/types/character";
import { CharacterDetail } from "@/components/CharacterDetail";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ name: string }>;
}

export default async function CharacterDetailPage({ params }: PageProps) {
  const { name } = await params;

  let character: ArtifactsCharacter;
  try {
    character = await fetchCharacterDetail(decodeURIComponent(name));
  } catch (e) {
    if (e instanceof BackendHttpError && e.status === 404) notFound();
    throw e;
  }

  return <CharacterDetail initialCharacter={character} />;
}
