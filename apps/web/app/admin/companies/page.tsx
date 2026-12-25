'use client'

import { WithBatch } from '@/components/admin/active-batch'
import { DriveManager } from '@/components/placements/DriveManager'

export default function AdminCompaniesPage() {
  return <WithBatch>{(batch) => <DriveManager batch={batch} />}</WithBatch>
}
