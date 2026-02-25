import { createClient, SupabaseClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("SUPABASE_URL or SUPABASE_KEY is missing in environment variables.");
}

export class SupabaseService {
  private client: SupabaseClient;

  constructor() {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      throw new Error("SUPABASE_URL and SUPABASE_KEY are required.");
    }
    this.client = createClient(SUPABASE_URL, SUPABASE_KEY);
  }

  async listTables() {
    // This query lists all tables in the public schema
    // Note: This requires appropriate permissions or accessing via pg_catalog if direct listing is restricted.
    // A simple way is to query information_schema.tables via rpc if available, or try to list common tables.
    // Supabase JS doesn't have a direct "list tables" method for client-side without admin access or specific RPC.
    // However, we can query `information_schema.tables` using the REST API if the user has permissions.
    
    try {
        // Attempt to query information_schema via standard query if enabled/allowed
        const { data, error } = await this.client
            .from('information_schema.tables')
            .select('table_name')
            .eq('table_schema', 'public');
            
        if (error) {
            // Fallback: if direct access to information_schema is blocked, 
            // we might need to rely on user providing table names or a stored procedure.
            // For now, let's return the error.
             throw new Error(`Failed to list tables: ${error.message}`);
        }
        return data.map((row: any) => row.table_name);
    } catch (error: any) {
         // Alternative: try a raw SQL query if enabled via an RPC function or similar mechanism
         // But for a generic client, we stick to standard API.
         throw new Error(`Failed to list tables: ${error.message}`);
    }
  }

  async getTableSchema(tableName: string) {
    try {
      // Query information_schema.columns
       // Note: This might fail if the user doesn't have permissions to view information_schema
      const { data, error } = await this.client
        .from('information_schema.columns')
        .select('column_name, data_type, is_nullable')
        .eq('table_schema', 'public')
        .eq('table_name', tableName);

      if (error) {
        throw new Error(`Failed to get schema for table ${tableName}: ${error.message}`);
      }
      return data;
    } catch (error: any) {
      throw new Error(`Failed to get schema for table ${tableName}: ${error.message}`);
    }
  }

  async select(tableName: string, columns: string = "*", filter: Record<string, any> = {}, limit: number = 10) {
    try {
      let query = this.client.from(tableName).select(columns);

      for (const [key, value] of Object.entries(filter)) {
        query = query.eq(key, value);
      }

      if (limit) {
        query = query.limit(limit);
      }

      const { data, error } = await query;

      if (error) {
        throw new Error(`Failed to select from ${tableName}: ${error.message}`);
      }
      return data;
    } catch (error: any) {
      throw new Error(`Failed to select from ${tableName}: ${error.message}`);
    }
  }

  async insert(tableName: string, data: any) {
    try {
      const { data: result, error } = await this.client
        .from(tableName)
        .insert(data)
        .select();

      if (error) {
        throw new Error(`Failed to insert into ${tableName}: ${error.message}`);
      }
      return result;
    } catch (error: any) {
      throw new Error(`Failed to insert into ${tableName}: ${error.message}`);
    }
  }

  async update(tableName: string, id: string | number, data: any, idColumn: string = "id") {
    try {
      const { data: result, error } = await this.client
        .from(tableName)
        .update(data)
        .eq(idColumn, id)
        .select();

      if (error) {
        throw new Error(`Failed to update ${tableName}: ${error.message}`);
      }
      return result;
    } catch (error: any) {
      throw new Error(`Failed to update ${tableName}: ${error.message}`);
    }
  }

  async delete(tableName: string, id: string | number, idColumn: string = "id") {
    try {
      const { error } = await this.client
        .from(tableName)
        .delete()
        .eq(idColumn, id);

      if (error) {
        throw new Error(`Failed to delete from ${tableName}: ${error.message}`);
      }
      return { success: true, message: `Deleted record with ${idColumn}=${id} from ${tableName}` };
    } catch (error: any) {
      throw new Error(`Failed to delete from ${tableName}: ${error.message}`);
    }
  }
  
  async runRpc(functionName: string, params: any = {}) {
      try {
          const { data, error } = await this.client.rpc(functionName, params);
          if (error) {
              throw new Error(`Failed to run RPC ${functionName}: ${error.message}`);
          }
          return data;
      } catch (error: any) {
          throw new Error(`Failed to run RPC ${functionName}: ${error.message}`);
      }
  }
}
