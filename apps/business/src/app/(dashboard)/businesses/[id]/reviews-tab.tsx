"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { Button } from "@findit-mm/ui/button";
import { Card, CardContent } from "@findit-mm/ui/card";
import { Textarea } from "@findit-mm/ui/textarea";

interface Review {
  id: string;
  rating: number;
  text: string;
  createdAt: string;
  user: { id: string; name: string };
  response: { id: string; text: string; createdAt: string } | null;
}

interface ReviewsResponse {
  results: Review[];
  total: number;
}

const PAGE_SIZE = 20;

export function ReviewsTab({ businessId }: { businessId: string }) {
  const [offset, setOffset] = useState(0);

  const query = useQuery<ReviewsResponse>({
    queryKey: ["business-reviews", businessId, offset],
    queryFn: () =>
      apiClient.get(`/business/businesses/${businessId}/reviews?limit=${PAGE_SIZE}&offset=${offset}`),
    placeholderData: keepPreviousData,
  });

  if (query.isLoading) {
    return <p className="text-sm text-slate-500">Loading…</p>;
  }

  const reviews = query.data?.results ?? [];
  const total = query.data?.total ?? 0;

  if (total === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-slate-500">
          No reviews yet.
        </CardContent>
      </Card>
    );
  }

  const from = offset + 1;
  const to = Math.min(offset + reviews.length, total);

  return (
    <div className="space-y-3">
      {reviews.map((review) => (
        <ReviewCard key={review.id} businessId={businessId} review={review} />
      ))}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-sm text-slate-500">
          {from}–{to} of {total}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={offset === 0 || query.isFetching}
            onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          >
            Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={offset + PAGE_SIZE >= total || query.isFetching}
            onClick={() => setOffset(offset + PAGE_SIZE)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

function ReviewCard({ businessId, review }: { businessId: string; review: Review }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.response?.text ?? "");
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => apiClient.post(`/business/reviews/${review.id}/respond`, { text }),
    onSuccess: () => {
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["business-reviews", businessId] });
      queryClient.invalidateQueries({ queryKey: ["business-dashboard", businessId] });
    },
  });

  return (
    <Card>
      <CardContent className="space-y-3 p-4 md:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Stars rating={review.rating} />
            <span className="text-sm font-medium">{review.user.name}</span>
          </div>
          <span className="text-xs text-slate-500">{new Date(review.createdAt).toLocaleDateString()}</span>
        </div>
        <p className="text-sm text-slate-700 whitespace-pre-wrap">{review.text}</p>

        {review.response && !editing ? (
          <div className="rounded-md border-l-2 border-brand-400 bg-brand-50 p-3">
            <div className="text-xs font-semibold uppercase text-brand-700">Your response</div>
            <p className="mt-1 text-sm text-slate-700 whitespace-pre-wrap">{review.response.text}</p>
            <button
              className="mt-2 text-xs text-brand-700 underline"
              onClick={() => {
                setText(review.response!.text);
                setEditing(true);
              }}
            >
              Edit response
            </button>
          </div>
        ) : editing || !review.response ? (
          <div className="space-y-2">
            <Textarea
              rows={3}
              placeholder="Write a public response…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            {mutation.error instanceof Error && (
              <p className="text-sm text-red-600">{mutation.error.message}</p>
            )}
            <div className="flex gap-2">
              {editing && (
                <Button variant="outline" size="sm" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => mutation.mutate()}
                disabled={mutation.isPending || text.trim().length < 1}
              >
                {review.response ? "Save response" : "Respond"}
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={
            i <= rating
              ? "size-4 fill-amber-400 stroke-amber-400"
              : "size-4 stroke-slate-300"
          }
        />
      ))}
    </div>
  );
}
