# Vercel, Convex and Neon are retired (December 18, 2026)

**Rule (owner).** Never use Vercel, Convex or Neon. Use Railway, GitHub and Replit.

**Before.** Panorama ran on Railway and refused Neon databases, but could still read the ChildCORE directory from Convex.
**Changed.** The shared network layer refuses all three providers before sending anything. The affected source reports "not connected".
**Why.** A rule in a document does not stop a request; this does.
**Proof.** `tests/retired-providers.test.ts`.
**Limits.** Covers requests made through the shared network layer. Dormant legacy code remains (Vercel Blob for old files, Vercel identity, preview-only scripts); it needs Vercel settings that Railway does not have. Other repositories are not covered.
