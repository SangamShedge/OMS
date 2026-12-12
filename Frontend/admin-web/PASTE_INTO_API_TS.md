Everything for Batch 0–1 is already inside `src/config/api.ts` (the `EP` object).
Only these two lines normally need editing:

    export const API_BASE_URL: string = 'https://your-backend.example.com/';
    export const MEDIA_BASE_URL: string = 'https://your-bucket.s3.ap-south-1.amazonaws.com/'; // '' if the API returns full URLs
