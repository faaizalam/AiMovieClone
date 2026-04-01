import { OpenAI } from "openai";
import dotenv from "dotenv";
import {
  ChromaClient,
  type Collection,
  type EmbeddingFunction,
} from "chromadb";

dotenv.config();

// Singleton ChromaDB client
let chromaClient: ChromaClient | null = null;
let moviesCollection: Collection | null = null;

// OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPEN_API_KEY,
});

// Custom OpenAI embedding function that implements ChromaDB's EmbeddingFunction interface
class OpenAIEmbeddingFunction implements EmbeddingFunction {
  name = "openai-text-embedding-3-small";

  async generate(texts: string[]): Promise<number[][]> {
    try {
      const response = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: texts,
        encoding_format: "float",
      });
      return response.data.map((item) => item.embedding);
    } catch (error) {
      console.error("Error generating embeddings:", error);
      throw new Error("Failed to generate embeddings");
    }
  }
}

// Create embedding function instance
const embeddingFunction = new OpenAIEmbeddingFunction();

/**
 * Initialize ChromaDB client and collection
 */
const initChromaDB = async (): Promise<Collection> => {
  try {
    if (!chromaClient) {
      chromaClient = new ChromaClient({
        port: 8000,
        host: "localhost",
      });
    }

    if (!moviesCollection) {
      moviesCollection = await chromaClient.getOrCreateCollection({
        name: "movies",
        embeddingFunction: embeddingFunction,
      });
    }

    return moviesCollection;
  } catch (error) {
    console.error("Error initializing ChromaDB:", error);
    throw new Error("Failed to initialize ChromaDB");
  }
};

/**
 * Combines movie metadata into a searchable text
 */
export const createMovieDocument = (
  title: string,
  category: string | null,
  description: string | null,
): string => {
  const parts = [
    `Title: ${title}`,
    category ? `Category: ${category}` : null,
    description ? `Description: ${description}` : null,
  ].filter(Boolean);

  return parts.join(". ");
};

/**
 * Add or update a movie in ChromaDB
 */
export const addMovieEmbedding = async (
  movieId: string,
  title: string,
  category: string | null,
  description: string | null,
): Promise<void> => {
  try {
    const collection = await initChromaDB();
    const document = createMovieDocument(title, category, description);

    await collection.upsert({
      ids: [movieId],
      documents: [document],
      metadatas: [
        {
          title,
          category: category || "",
          description: description || "",
        },
      ],
    });
  } catch (error) {
    console.error("Error adding movie embedding:", error);
    throw new Error("Failed to add movie embedding");
  }
};

export type SimilarMovie = {
  id: string;
  distance: number;
  metadata: {
    title: string;
    category: string;
    description: string;
  };
};

export type SimilarMoviesResult = {
  movies: SimilarMovie[];
  query: string;
};

/**
 * Search for similar movies - returns flattened, ranked results
 */
export const searchSimilarMovies = async (
  query: string,
  nResults: number = 10,
): Promise<SimilarMoviesResult> => {
  try {
    const collection = await initChromaDB();

    const results = await collection.query({
      queryTexts: [query],
      nResults,
    });

    console.log(results, "res");
    // Flatten and combine the results into clean objects
    const movies: SimilarMovie[] = (results.ids[0] || []).map((id, index) => ({
      id,
      distance: results.distances?.[0]?.[index] ?? 1,
      metadata: (results.metadatas?.[0]?.[
        index
      ] as SimilarMovie["metadata"]) || {
        title: "",
        category: "",
        description: "",
      },
    }));

    return { movies, query };
  } catch (error) {
    console.error("Error searching movies:", error);
    throw new Error("Failed to search movies");
  }
};

/**
 * Delete a movie from ChromaDB
 */
export const deleteMovieEmbedding = async (movieId: string): Promise<void> => {
  try {
    const collection = await initChromaDB();
    await collection.delete({
      ids: [movieId],
    });
  } catch (error) {
    console.error("Error deleting movie embedding:", error);
    throw new Error("Failed to delete movie embedding");
  }
};

export const updateMovieEmbedding = async (
  movieId: string,
  title: string,
  category: string | null,
  description: string | null,
): Promise<void> => {
  try {
    const collection = await initChromaDB();
    const document = createMovieDocument(title, category, description);
    await collection.upsert({
      ids: [movieId],
      documents: [document],
      metadatas: [
        {
          title,
          category: category || "",
          description: description || "",
        },
      ],
    });
  } catch (error) {
    console.error("Error updating movie embedding:", error);
    throw new Error("Failed to update movie embedding");
  }
};
