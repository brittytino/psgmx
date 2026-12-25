'use client'

import { BatchProvider, BatchSelect, WithBatch } from '@/components/admin/active-batch'
import { DriveManager } from '@/components/placements/DriveManager'

export default function FacultyCompaniesPage() {
  return <BatchProvider all><div className="flex justify-end"><BatchSelect /></div><WithBatch>{(batch) => <DriveManager batch={batch} />}</WithBatch></BatchProvider>
}
