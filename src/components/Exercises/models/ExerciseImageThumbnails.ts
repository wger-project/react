import { Adapter } from "@/core/lib/Adapter";

export type ApiExerciseImageThumbnailsType = {
    small: string,
    medium: string
}

export type ExerciseImageThumbnailsConstructorParams = {
    small: string;
    medium: string;
};

/**
 * Note: all the strings are URLs to the images
 */
export class ExerciseImageThumbnails {
    public small: string;
    public medium: string;

    constructor(params: ExerciseImageThumbnailsConstructorParams) {
        this.small = params.small;
        this.medium = params.medium;
    }

    static fromJson(json: ApiExerciseImageThumbnailsType): ExerciseImageThumbnails {
        return adapter.fromJson(json);
    }
}

class ExerciseImageThumbnailsAdapter implements Adapter<ExerciseImageThumbnails> {
    fromJson(item: ApiExerciseImageThumbnailsType): ExerciseImageThumbnails {
        return new ExerciseImageThumbnails({
            small: item.small,
            medium: item.medium,
        });
    }
}

const adapter = new ExerciseImageThumbnailsAdapter();
