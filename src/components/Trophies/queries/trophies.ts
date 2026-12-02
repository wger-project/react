import { useQuery } from "@tanstack/react-query";
import { getUserTrophies } from "@/components/Trophies/api/userTrophies";
import { getUserTrophyProgression } from "@/components/Trophies/api/userTrophyProgression";
import { QueryKey } from "@/core/lib/consts";

export const useUserTrophiesQuery = () => useQuery({
    queryFn: () => getUserTrophies(),
    queryKey: [QueryKey.USER_TROPHIES],
});

export const useUserTrophyProgressionQuery = () => useQuery({
    queryFn: () => getUserTrophyProgression(),
    queryKey: [QueryKey.USER_TROPHY_PROGRESSION],
});
