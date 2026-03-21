import { apiClient } from './client'
import type {
  Property,
  PropertyFilters,
  PropertySearchResponse,
  RoofIQData,
  SolarFitData,
  DrivewayProData,
  PermitScopeData,
} from '@/types/property'

export async function searchProperties(
  filters: PropertyFilters
): Promise<PropertySearchResponse> {
  const response = await apiClient.post<PropertySearchResponse>(
    '/api/v1/properties/search',
    filters
  )
  return response.data
}

export async function getProperty(id: string): Promise<Property> {
  const response = await apiClient.get<Property>(`/api/v1/properties/${id}`)
  return response.data
}

export async function getRoofIQData(propertyId: string): Promise<RoofIQData> {
  const response = await apiClient.get<RoofIQData>(
    `/api/v1/properties/${propertyId}/roofiq`
  )
  return response.data
}

export async function getSolarFitData(
  propertyId: string
): Promise<SolarFitData> {
  const response = await apiClient.get<SolarFitData>(
    `/api/v1/properties/${propertyId}/solarfit`
  )
  return response.data
}

export async function getDrivewayProData(
  propertyId: string
): Promise<DrivewayProData> {
  const response = await apiClient.get<DrivewayProData>(
    `/api/v1/properties/${propertyId}/drivewaypro`
  )
  return response.data
}

export async function getPermitScopeData(
  propertyId: string
): Promise<PermitScopeData> {
  const response = await apiClient.get<PermitScopeData>(
    `/api/v1/properties/${propertyId}/permitscope`
  )
  return response.data
}
